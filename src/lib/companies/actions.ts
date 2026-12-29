"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { companySchema } from "@/lib/validation/company";
import { groupNameSchema } from "@/lib/validation/group";
import { z } from "zod";
import { membershipChanges } from "./grouping";
import { PHOTO_BUCKET } from "@/lib/trips/storage";
import { vi } from "@/lib/i18n/vi";
import { findDuplicateName } from "./match";
import { isOwnGatePhotoPath } from "./storage";

export type SaveResult =
  | { ok: true; id: string }
  | {
      ok: false;
      message: string;
      /** Set when the message belongs under one field rather than the form. */
      field?: "displayName";
      /** The company already using the name, so the form can link to it. */
      duplicateId?: string;
    };

/**
 * Validates on the server as well as in the form. A client can post anything;
 * the browser-side check is only there to be fast and friendly.
 *
 * The gate photo is already in the bucket by the time this runs — the browser
 * uploads it directly, like delivery photos — so only its path arrives here.
 * If this returns ok: false the browser deletes the file it just uploaded.
 */
export async function saveCompany(
  companyId: string | null,
  raw: unknown,
): Promise<SaveResult> {
  const parsed = companySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ",
    };
  }

  const v = parsed.data;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: "Phiên đăng nhập đã hết hạn" };

  if (
    v.gatePhotoPath !== null &&
    !isOwnGatePhotoPath(user.id, v.gatePhotoPath)
  ) {
    return { ok: false, message: "Ảnh mã vào cổng không hợp lệ" };
  }

  // No two of your own companies share a name (case and spacing ignored).
  // Checked here rather than with a unique index: data from before this rule
  // may already hold duplicates — that is what merging is for — and an index
  // would refuse to build over them. Other people's public companies do not
  // count; they are not in your list.
  const { data: own, error: ownError } = await supabase
    .from("companies")
    .select("id, display_name")
    .eq("user_id", user.id);
  if (ownError) return { ok: false, message: ownError.message };

  const duplicate = findDuplicateName(own ?? [], v.displayName, companyId);
  if (duplicate) {
    return {
      ok: false,
      message: vi.companyForm.duplicateName(duplicate.display_name),
      field: "displayName",
      duplicateId: duplicate.id,
    };
  }

  // Read before writing: once the row is updated, the old path is gone and
  // so is the only way to find the file it named.
  let previousPhoto: string | null = null;
  if (companyId) {
    const { data: current } = await supabase
      .from("companies")
      .select("gate_photo_path")
      .eq("id", companyId)
      .maybeSingle();
    previousPhoto = current?.gate_photo_path ?? null;
  }

  const { data, error } = await supabase.rpc("save_company", {
    p_company_id: companyId,
    p_display_name: v.displayName,
    p_address: v.address,
    p_lat: v.lat,
    p_lng: v.lng,
    p_note: v.note,
    p_is_public: v.isPublic,
    p_contacts: v.contacts.map((c) => ({
      contact_name: c.contactName,
      phone: c.phone,
    })),
  });

  if (error) return { ok: false, message: error.message };
  const id = data as string;

  // Group and gate photo go in a separate statement rather than as new
  // save_company parameters: changing that signature means a second
  // definition of the function (CLAUDE.md §3.8). The cost is that the two
  // writes are not one transaction.
  const photoChanged = v.gatePhotoPath !== previousPhoto;
  const { error: extraError } = await supabase
    .from("companies")
    .update({
      group_id: v.groupId,
      ...(photoChanged ? { gate_photo_path: v.gatePhotoPath } : {}),
    })
    .eq("id", id);

  if (extraError) {
    return {
      ok: false,
      // 23503: the composite foreign key refused the group — deleted in the
      // meantime, or not this user's.
      message:
        extraError.code === "23503"
          ? vi.groups.gone
          : vi.companyForm.savedButExtraFailed(extraError.message),
    };
  }

  if (photoChanged) {
    // Row first, file second here, unlike deletes: the replaced file must
    // outlive the row that pointed at it, or a failed update above would
    // leave the company showing a broken image. A failure now only orphans
    // the old file (CLAUDE.md §12).
    if (previousPhoto) {
      await supabase.storage.from(PHOTO_BUCKET).remove([previousPhoto]);
    }
  }

  revalidatePath("/companies");
  revalidatePath("/");

  return { ok: true, id };
}

export async function deleteCompany(
  companyId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = await createClient();

  const { data: current } = await supabase
    .from("companies")
    .select("gate_photo_path")
    .eq("id", companyId)
    .maybeSingle();

  // File first, row second (CLAUDE.md §7): once the row is gone nothing
  // names the file. A storage failure is not fatal — better an orphaned
  // file than a company that cannot be deleted.
  if (current?.gate_photo_path) {
    await supabase.storage.from(PHOTO_BUCKET).remove([current.gate_photo_path]);
  }

  // RLS restricts deletes to the owner, so no ownership check is needed here.
  const { error } = await supabase
    .from("companies")
    .delete()
    .eq("id", companyId);

  if (error) return { ok: false, message: error.message };

  revalidatePath("/companies");
  revalidatePath("/");

  return { ok: true };
}

type GroupResult =
  | { ok: true; id: string; name: string; is_far: boolean }
  | { ok: false; message: string };

/** Postgres' unique-violation code: the name is taken (case ignored). */
const UNIQUE_VIOLATION = "23505";

/**
 * Creates a group and hands it back, so the caller can select it at once —
 * the "tạo nhanh" buttons on the list and in the company form.
 */
export async function createGroup(
  raw: unknown,
  isFar: unknown = false,
): Promise<GroupResult> {
  const parsed = groupNameSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("company_groups")
    .insert({ name: parsed.data, is_far: isFar === true })
    .select("id, name, is_far")
    .single();

  if (error) {
    return {
      ok: false,
      message:
        error.code === UNIQUE_VIOLATION
          ? vi.groups.duplicate(parsed.data)
          : error.message,
    };
  }

  revalidatePath("/companies");
  revalidatePath("/");
  return { ok: true, id: data.id, name: data.name, is_far: data.is_far };
}

/**
 * Saves the group editor: the group's name and exactly which companies are in
 * it. Only companies in no group can join: a company sits in one group, and
 * one already filed elsewhere stays there (the editor does not offer it).
 * Unticking leaves a company ungrouped, not deleted.
 *
 * Who joins and who leaves is worked out against the members as they are now
 * in the database, not as the browser last saw them.
 *
 * Three statements, not one transaction: doing this atomically would need a
 * new Postgres function and another migration to run. If one fails half way
 * the group is left partly updated but nothing is lost, and opening the
 * editor again shows exactly where it stands.
 */
export async function updateGroup(
  groupId: string,
  raw: { name: unknown; memberIds: unknown; isFar?: unknown },
): Promise<GroupResult> {
  const parsedName = groupNameSchema.safeParse(raw.name);
  if (!parsedName.success) {
    return { ok: false, message: parsedName.error.issues[0]?.message ?? "" };
  }
  const parsedIds = memberIdsSchema.safeParse(raw.memberIds);
  if (!parsedIds.success) {
    return { ok: false, message: "Danh sách công ty không hợp lệ" };
  }

  const supabase = await createClient();

  // Rename first: a duplicate name stops everything before any company moves.
  // RLS limits the update to the owner; no row back means not found or not
  // theirs, which reads the same to the user.
  const { data: group, error: renameError } = await supabase
    .from("company_groups")
    .update({ name: parsedName.data, is_far: raw.isFar === true })
    .eq("id", groupId)
    .select("id, name, is_far")
    .maybeSingle();

  if (renameError) {
    return {
      ok: false,
      message:
        renameError.code === UNIQUE_VIOLATION
          ? vi.groups.duplicate(parsedName.data)
          : renameError.message,
    };
  }
  if (!group) return { ok: false, message: vi.groups.gone };

  const { data: current, error: readError } = await supabase
    .from("companies")
    .select("id")
    .eq("group_id", groupId);
  if (readError) return { ok: false, message: readError.message };

  const { add, remove } = membershipChanges(
    (current ?? []).map((c) => c.id),
    parsedIds.data,
  );

  if (remove.length > 0) {
    const { error } = await supabase
      .from("companies")
      .update({ group_id: null })
      .in("id", remove);
    if (error) return { ok: false, message: error.message };
  }

  // Only companies still in no group are taken, so a stale screen or a
  // forged id cannot pull a company out of another group. RLS limits this to
  // the owner's companies, and the composite foreign key to their own groups.
  if (add.length > 0) {
    const { error } = await supabase
      .from("companies")
      .update({ group_id: groupId })
      .in("id", add)
      .is("group_id", null);
    if (error) return { ok: false, message: error.message };
  }

  revalidatePath("/companies");
  revalidatePath("/");
  // The calendar's far marks follow the group's switch.
  revalidatePath("/trips", "layout");
  return { ok: true, id: group.id, name: group.name, is_far: group.is_far };
}

/** A sane cap: the rider has a few dozen companies, not thousands. */
const memberIdsSchema = z.array(z.string().trim().min(1)).max(1000);

/**
 * Deletes a group. Its companies are NOT deleted: the foreign key sets their
 * group_id back to null and they show up ungrouped.
 */
export async function deleteGroup(
  groupId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("company_groups")
    .delete()
    .eq("id", groupId);

  if (error) return { ok: false, message: error.message };

  revalidatePath("/companies");
  revalidatePath("/");
  return { ok: true };
}

/**
 * Folds every source company into the target and deletes the sources. The
 * whole database side is one transaction in merge_companies; see the
 * migration for what moves where.
 *
 * The RPC hands back the gate-photo files nothing points at any more, and
 * they are removed only after it has committed: a merge that fails must not
 * have deleted photos the companies still show.
 */
export async function mergeCompanies(
  targetId: string,
  sourceIds: string[],
): Promise<{ ok: true } | { ok: false; message: string }> {
  const sources = [...new Set(sourceIds)].filter((id) => id !== targetId);
  if (sources.length === 0) {
    return { ok: false, message: "Chọn ít nhất một công ty để gộp" };
  }

  const supabase = await createClient();
  const { data: orphans, error } = await supabase.rpc("merge_companies", {
    p_target_id: targetId,
    p_source_ids: sources,
  });

  if (error) return { ok: false, message: error.message };

  if (orphans && orphans.length > 0) {
    await supabase.storage.from(PHOTO_BUCKET).remove(orphans);
  }

  revalidatePath("/companies");
  revalidatePath("/");
  revalidatePath("/trips", "layout");

  return { ok: true };
}
