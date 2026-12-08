import { normalisePhone, phoneSchema } from "@/lib/validation/company";

/**
 * Link that opens a Zalo chat with this number — the Zalo app on a phone that
 * has it, zalo.me in the browser otherwise. Zalo wants the local form, so
 * +84 becomes a leading 0. Null when the number is not a valid Vietnamese one:
 * a link to the wrong person is worse than no link.
 */
export function zaloUrl(phone: string): string | null {
  const parsed = phoneSchema.safeParse(phone);
  if (!parsed.success || !parsed.data) return null;
  const local = parsed.data.startsWith("+84")
    ? `0${parsed.data.slice(3)}`
    : parsed.data;
  return `https://zalo.me/${local}`;
}

/** The number as it should land on the clipboard: digits only, no spaces. */
export function phoneForClipboard(phone: string): string {
  return normalisePhone(phone);
}
