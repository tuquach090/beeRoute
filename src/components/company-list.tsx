"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Combine,
  FolderPlus,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { RowChevron } from "@/components/row-chevron";
import { GroupEditSheet } from "@/components/group-edit-sheet";
import { GroupNameDialog } from "@/components/group-name-dialog";
import { GroupSection } from "@/components/group-section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createGroup,
  deleteGroup,
  mergeCompanies,
} from "@/lib/companies/actions";
import { groupCompanies, type GroupLite } from "@/lib/companies/grouping";
import { buildPlaceLink } from "@/lib/google-maps/build-links";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";
import type { CompanyWithContacts } from "@/lib/companies/queries";

/**
 * The company list: groups as an accordion first, ungrouped companies after
 * them at the same level. A search box on top, quick group create, an editor
 * per group (its name and which companies are in it), delete, and a merge
 * mode: tick the duplicates, pick which one survives, and the rest fold into
 * it (merge_companies in the migration).
 */
export function CompanyList({
  companies,
  groups,
}: {
  companies: CompanyWithContacts[];
  groups: GroupLite[];
}) {
  const router = useRouter();
  const [merging, setMerging] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState("");
  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [editing, setEditing] = useState<GroupLite | null>(null);
  const [deleting, setDeleting] = useState<GroupLite | null>(null);
  const [deletePending, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const grouped = useMemo(
    () => groupCompanies(companies, groups, query),
    [companies, groups, query],
  );
  const shownCount =
    grouped.groups.reduce((n, g) => n + g.companies.length, 0) +
    grouped.ungrouped.length;
  const searching = query.trim() !== "";
  const memberCount = (id: string) =>
    companies.filter((c) => c.group_id === id).length;

  function toggleGroup(id: string) {
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function submitNewGroup(name: string, isFar: boolean) {
    const result = await createGroup(name, isFar);
    if (!result.ok) return result;
    // Open a new group straight away, so it is obvious where it went.
    setOpenGroups((prev) => new Set(prev).add(result.id));
    router.refresh();
    return { ok: true as const };
  }

  function groupSaved(id: string) {
    setEditing(null);
    // Show the group just edited open, so the change is visible.
    setOpenGroups((prev) => new Set(prev).add(id));
    router.refresh();
  }

  function confirmDelete() {
    if (!deleting) return;
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteGroup(deleting.id);
      if (!result.ok) {
        setDeleteError(result.message);
        return;
      }
      setDeleting(null);
      router.refresh();
    });
  }

  function row(c: CompanyWithContacts) {
    return (
      <CompanyRow
        key={c.id}
        company={c}
        merging={merging}
        checked={selected.includes(c.id)}
        onToggle={() => toggle(c.id)}
      />
    );
  }

  const chosen = companies.filter((c) => selected.includes(c.id));
  const target = chosen.find((c) => c.id === targetId) ?? null;

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function exitMerge() {
    setMerging(false);
    setSelected([]);
    setTargetId(null);
    setError(null);
  }

  function confirm() {
    if (!target) return;
    setError(null);
    startTransition(async () => {
      const result = await mergeCompanies(
        target.id,
        // Selection order decides whose photo a photo-less target inherits.
        selected.filter((id) => id !== target.id),
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      exitMerge();
      router.refresh();
    });
  }

  return (
    <>
      {/* Sticks under the app header so it stays one tap away while
          scrolling a long list. */}
      <div
        className="bg-background sticky z-10 -mx-4 px-4 py-2"
        style={{ top: "calc(3.5rem + env(safe-area-inset-top, 0px))" }}
      >
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={vi.companies.searchPlaceholder}
            aria-label={vi.companies.search}
            enterKeyHint="search"
            autoComplete="off"
            className="h-12 pr-11 pl-9"
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 size-10 -translate-y-1/2"
              aria-label={vi.companies.clearSearch}
              onClick={() => setQuery("")}
            >
              <X className="size-4" aria-hidden />
            </Button>
          )}
        </div>
        {query.trim() && (
          <p
            className="text-muted-foreground tnum mt-1.5 text-xs"
            aria-live="polite"
          >
            {vi.companies.resultCount(shownCount, companies.length)}
          </p>
        )}
      </div>

      {merging ? (
        <p className="bg-tint text-tint-foreground rounded-xl p-3 text-sm leading-5">
          {vi.merge.selectHint}
        </p>
      ) : (
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="h-11 flex-1 gap-2"
            onClick={() => setCreatingGroup(true)}
          >
            <FolderPlus className="size-4" aria-hidden />
            {vi.groups.create}
          </Button>
          {companies.length >= 2 && (
            <Button
              variant="outline"
              className="h-11 flex-1 gap-2"
              onClick={() => setMerging(true)}
            >
              <Combine className="size-4" aria-hidden />
              {vi.merge.start}
            </Button>
          )}
        </div>
      )}

      {searching && shownCount === 0 && (
        <p className="text-muted-foreground py-8 text-center text-sm">
          {vi.companies.notFound}
        </p>
      )}

      <ul className={cn("space-y-2", merging && "pb-20")}>
        {grouped.groups.map(({ group, companies: members }) => (
          <GroupSection
            key={group.id}
            name={group.name}
            count={members.length}
            far={group.is_far}
            // A search forces matching groups open; otherwise the rider decides.
            open={searching || openGroups.has(group.id)}
            onToggle={() => toggleGroup(group.id)}
            actions={
              !merging && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-10"
                    aria-label={`${vi.groups.edit}: ${group.name}`}
                    onClick={() => setEditing(group)}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-destructive size-10"
                    aria-label={`${vi.groups.delete}: ${group.name}`}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleting(group);
                    }}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </>
              )
            }
          >
            {members.map(row)}
          </GroupSection>
        ))}
        {grouped.ungrouped.map(row)}
      </ul>

      {merging && (
        <div
          className="fixed inset-x-0 bottom-tabbar z-20 border-t bg-card/95 px-4 py-3 backdrop-blur"
          style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
          <div className="mx-auto flex max-w-md gap-3">
            <Button
              variant="outline"
              className="h-action flex-1"
              onClick={exitMerge}
            >
              {vi.merge.cancel}
            </Button>
            <Button
              className="h-action flex-[2] gap-2 text-base font-semibold"
              disabled={selected.length < 2}
              onClick={() => setTargetId(selected[0])}
            >
              <Combine className="size-4" aria-hidden />
              {vi.merge.next(selected.length)}
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={targetId !== null}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setTargetId(null);
            setError(null);
          }
        }}
      >
        <DialogContent className="max-h-[85dvh] max-w-sm overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-left">
              {vi.merge.pickTitle}
            </DialogTitle>
            <DialogDescription className="text-left">
              {vi.merge.pickBody}
            </DialogDescription>
          </DialogHeader>

          <ul
            role="radiogroup"
            aria-label={vi.merge.pickTitle}
            className="space-y-2"
          >
            {chosen.map((c) => {
              const on = c.id === targetId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setTargetId(c.id)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors",
                      on ? "border-primary bg-tint" : "bg-card hover:bg-muted",
                    )}
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40",
                      )}
                      aria-hidden
                    >
                      {on && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block font-medium",
                          on ? "text-tint-foreground" : "text-foreground",
                        )}
                      >
                        {c.display_name}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-muted-foreground wrap-anywhere">
                        {c.address}
                      </span>
                      <span className="mt-1 block text-xs font-semibold">
                        {on ? vi.merge.keeps : vi.merge.goes}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {error && (
            <p className="bg-destructive/10 text-destructive rounded-lg p-2.5 text-sm">
              {error}
            </p>
          )}

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button
              variant="destructive"
              className="h-12 w-full gap-2 font-semibold"
              onClick={confirm}
              disabled={!target || pending}
            >
              {pending && (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              )}
              {target
                ? vi.merge.confirm(chosen.length - 1, target.display_name)
                : null}
            </Button>
            <Button
              variant="outline"
              className="h-12 w-full"
              onClick={() => setTargetId(null)}
              disabled={pending}
            >
              {vi.merge.back}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <GroupNameDialog
        open={creatingGroup}
        onOpenChange={setCreatingGroup}
        title={vi.groups.createTitle}
        onSubmit={submitNewGroup}
      />

      {editing && (
        <GroupEditSheet
          // Keyed so each group's editor starts from that group's members.
          key={editing.id}
          group={editing}
          companies={companies}
          onClose={() => setEditing(null)}
          onSaved={() => groupSaved(editing.id)}
        />
      )}

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => !open && !deletePending && setDeleting(null)}
      >
        <DialogContent className="max-w-xs rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-left">
              {vi.groups.deleteConfirmTitle}
            </DialogTitle>
            <DialogDescription className="text-left">
              {deleting &&
                vi.groups.deleteConfirmBody(
                  deleting.name,
                  memberCount(deleting.id),
                )}
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <p className="bg-destructive/10 text-destructive rounded-lg p-2.5 text-sm">
              {deleteError}
            </p>
          )}
          <DialogFooter className="flex-row gap-3">
            <Button
              variant="outline"
              className="h-12 flex-1"
              onClick={() => setDeleting(null)}
              disabled={deletePending}
            >
              {vi.groups.cancel}
            </Button>
            <Button
              variant="destructive"
              className="h-12 flex-1 gap-2"
              onClick={confirmDelete}
              disabled={deletePending}
            >
              {deletePending && (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              )}
              {vi.groups.delete}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** One company: a link to edit it, or a checkbox row in merge mode. */
function CompanyRow({
  company: c,
  merging,
  checked,
  onToggle,
}: {
  company: CompanyWithContacts;
  merging: boolean;
  checked: boolean;
  onToggle: () => void;
}) {
  const body = (
    <span className="min-w-0 flex-1">
      <span className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{c.display_name}</span>
        {c.is_public && (
          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-foreground">
            <Globe className="size-3" aria-hidden />
            {vi.companies.publicBadge}
          </span>
        )}
      </span>
      <span className="mt-0.5 block text-sm leading-5 text-muted-foreground wrap-anywhere">
        {c.address}
      </span>
      <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Phone className="size-3" aria-hidden />
        {c.company_contacts.length > 0
          ? vi.companies.contactCount(c.company_contacts.length)
          : vi.companies.noContact}
      </span>
    </span>
  );

  return (
    <li>
      {merging ? (
        <label
          className={cn(
            "flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors",
            checked ? "border-primary bg-tint" : "bg-card hover:bg-muted",
          )}
        >
          <Checkbox checked={checked} onCheckedChange={onToggle} />
          {body}
        </label>
      ) : (
        // Two targets side by side rather than nested — a link inside a link
        // is invalid HTML: the card body edits, the strip on the right opens
        // the place in Google Maps.
        <div className="flex items-stretch overflow-hidden rounded-xl border bg-card">
          <Link
            href={`/companies/${c.id}/edit`}
            className="flex min-w-0 flex-1 items-center gap-3 p-4 transition-colors hover:bg-muted"
          >
            {body}
            <RowChevron />
          </Link>
          <a
            href={buildPlaceLink({
              location: { lat: c.lat, lng: c.lng },
              name: c.display_name,
              address: c.address,
            })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={vi.companies.openMapFor(c.display_name)}
            className="text-primary dark:text-brand-light hover:bg-muted flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-l text-[11px] font-semibold transition-colors"
          >
            <MapPin className="size-5" aria-hidden />
            {vi.companies.openMap}
          </a>
        </div>
      )}
    </li>
  );
}
