import { normalisePhone, phoneSchema } from "@/lib/validation/company";
import { normaliseForSearch } from "@/lib/companies/match";

/**
 * Turning the text read off a photo (business card, signboard, delivery slip)
 * into company fields — by the rider, line by line, not by guesswork. These
 * pure helpers split the OCR text into lines, pull phone numbers out of a
 * line, pre-select a likely field for each line as a starting point, and build
 * the form values from what the rider finally assigned.
 *
 * No AI and no network (owner's call, 13/12/2026): the OCR runs on the phone
 * with Tesseract.js, and everything here is plain string handling.
 */

export type LineField =
  "ignore" | "company" | "address" | "phone" | "contactName" | "note";

export const LINE_FIELDS: LineField[] = [
  "ignore",
  "company",
  "address",
  "phone",
  "contactName",
  "note",
];

/** OCR text → trimmed, non-empty lines worth showing. */
export function splitOcrLines(text: string): string[] {
  return (
    text
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+/g, " ").trim())
      // A line with fewer than two letters or digits is OCR dust — a stray
      // border, a logo fragment.
      .filter((l) => (l.match(/[\p{L}\p{N}]/gu) ?? []).length >= 2)
  );
}

/**
 * Runs of digits that might be a phone number, separators allowed:
 * "0901 234 567", "090.123.4567", "(028) 3812 3456", "+84 90 123 4567".
 */
// Long enough to take two numbers run together; splitRunTogether divides them.
const PHONE_CANDIDATE = /(?:\+?84|\(?0)[\d\s.\-()]{7,32}\d/g;

/**
 * What separates two numbers printed on one line: " - ", " / ", "|", ",",
 * ";" or a wide gap. Split on these first, or "0901234567 - 0912345678"
 * reads as one 20-digit number.
 */
const NUMBER_DELIMITERS = /\s[-–—/|,;]\s|[/|,;]|\s{2,}/;

const isPhone = (s: string) => {
  const parsed = phoneSchema.safeParse(s);
  return parsed.success && parsed.data ? parsed.data : null;
};

/**
 * One candidate may still hold two numbers run together with a single space
 * ("0901234567 0912345678"). Peel valid 10- or 11-digit numbers off the front
 * until nothing is left; give up (no numbers) if the digits do not divide.
 */
function splitRunTogether(digits: string): string[] {
  const whole = isPhone(digits);
  if (whole) return [whole];
  for (const len of [10, 11]) {
    const head = isPhone(digits.slice(0, len));
    if (!head) continue;
    const rest = digits.slice(len);
    if (!rest) return [head];
    const tail = splitRunTogether(rest);
    if (tail.length > 0) return [head, ...tail];
  }
  return [];
}

/** Valid Vietnamese numbers in a line, normalised, without duplicates. */
export function extractPhones(line: string): string[] {
  const found: string[] = [];
  for (const piece of line.split(NUMBER_DELIMITERS)) {
    for (const candidate of piece.match(PHONE_CANDIDATE) ?? []) {
      for (const phone of splitRunTogether(normalisePhone(candidate))) {
        if (!found.includes(phone)) found.push(phone);
      }
    }
  }
  return found;
}

/**
 * Words printed before a number ("ĐT:", "Hotline", "Số điện thoại"), dropped
 * so the name left beside it is clean. Compared without accents, so "ĐT" and
 * "Điện thoại" match as well as "DT".
 */
const PHONE_LABEL_WORDS = new Set([
  "tel",
  "phone",
  "mobile",
  "mob",
  "hotline",
  "fax",
  "zalo",
  "dt",
  "dtdd",
  "sdt",
  "so",
  "dien",
  "thoai",
  "di",
  "dong",
]);

const COMPANY_HINT =
  /\b(?:cong ty|cty|tnhh|co\.?,?\s*ltd|ltd|limited|corp|corporation|jsc|co phan|inc|group|vina)\b/;
const ADDRESS_HINT =
  /\b(?:dia chi|d\/c|dc|phuong|p\.|quan|q\.|huyen|tinh|tp\.?|thanh pho|kcn|khu cong nghiep|duong|so nha|lo|ward|district|province|street|road|viet nam|vietnam)\b/;
const NAME_HINT =
  /\b(?:anh|chi|mr|mrs|ms|giam doc|director|manager|ke toan|thu kho|bao ve|phong|truong phong|nhan vien|sales)\b/;

/**
 * A first guess at what a line is, so most rows arrive already set. Only a
 * suggestion: the rider sees every line and changes whatever is wrong.
 * Checked in this order because a company line can mention "Việt Nam" and a
 * name line can carry a number.
 */
export function guessField(line: string): LineField {
  if (extractPhones(line).length > 0) return "phone";
  const plain = normaliseForSearch(line);
  if (COMPANY_HINT.test(plain)) return "company";
  if (ADDRESS_HINT.test(plain)) return "address";
  if (NAME_HINT.test(plain)) return "contactName";
  return "ignore";
}

export type ScannedLine = { text: string; field: LineField };

export type ScanResult = {
  displayName: string | null;
  address: string | null;
  note: string | null;
  contacts: { contactName: string; phone: string }[];
};

/** "Địa chỉ:", "ĐC:", "Đ/c -", "Address:" printed before an address. */
const ADDRESS_LABEL =
  /^\s*(?:địa\s*chỉ|dia\s*chi|đ\/c|đc|dc|address|addr)\s*[:.\-–]\s*/iu;

/** What is left of a phone line once its numbers and labels are gone. */
function nameBesidePhones(line: string): string {
  return line
    .replace(PHONE_CANDIDATE, " ")
    .replace(/[|:;,\-–—/()]+/g, " ")
    .split(/\s+/)
    .filter((word) => {
      const plain = normaliseForSearch(word).replace(/[^a-z]/g, "");
      return plain !== "" && !PHONE_LABEL_WORDS.has(plain);
    })
    .join(" ")
    .trim();
}

/**
 * Builds the values to put in the company form from the rider's assignments,
 * lines kept in their order on the photo:
 *
 *   company      joined with spaces (a name broken over two lines)
 *   address      joined with ", "
 *   note         one per line
 *   phone        every number in the line becomes a contact; text left
 *                beside the number ("Anh Hùng - 0901…") is its name
 *   contactName  names the next phone that has no name of its own; one with
 *                no phone after it becomes a name-only contact
 */
export function buildScanResult(lines: ScannedLine[]): ScanResult {
  const pick = (field: LineField) =>
    lines.filter((l) => l.field === field).map((l) => l.text.trim());

  const company = pick("company").join(" ").trim();
  const address = pick("address")
    .map((l) => l.replace(ADDRESS_LABEL, "").trim())
    .filter(Boolean)
    .join(", ");
  const note = pick("note").join("\n").trim();

  const contacts: { contactName: string; phone: string }[] = [];
  const pendingNames: string[] = [];

  for (const line of lines) {
    if (line.field === "contactName") {
      pendingNames.push(line.text.trim());
    } else if (line.field === "phone") {
      const phones = extractPhones(line.text);
      const beside = nameBesidePhones(line.text);
      // A line marked as a phone with no valid number keeps the rider's
      // choice visible as a name-only row they can fix, rather than vanish.
      if (phones.length === 0) {
        contacts.push({ contactName: line.text.trim(), phone: "" });
        continue;
      }
      for (const phone of phones) {
        const name = beside || pendingNames.shift() || "";
        contacts.push({ contactName: name, phone });
      }
    }
  }
  for (const name of pendingNames)
    contacts.push({ contactName: name, phone: "" });

  return {
    displayName: company || null,
    address: address || null,
    note: note || null,
    contacts,
  };
}

/** The number as it goes on the clipboard from a phone line. */
export function copyTextFor(line: string): string {
  const phones = extractPhones(line);
  return phones.length === 1 ? normalisePhone(phones[0]) : line;
}
