import { z } from "zod";

/** Kept in step with the check constraint on company_groups.name. */
export const GROUP_NAME_MAX = 60;

/**
 * A group's name, tidied before it is compared or saved: NFC so pasted text
 * matches typed text, and runs of spaces collapsed so "Bình  Dương" cannot
 * slip past the unique index as a different name. Idempotent, so the server
 * action can re-parse what the browser already parsed.
 */
export const groupNameSchema = z
  .string({ error: "Phải nhập tên nhóm" })
  .transform((v) => v.normalize("NFC").trim().replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(1, "Phải nhập tên nhóm")
      .max(GROUP_NAME_MAX, `Tối đa ${GROUP_NAME_MAX} ký tự`),
  );
