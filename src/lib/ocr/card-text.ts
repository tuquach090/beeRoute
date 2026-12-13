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

/**
 * Dates and clock times, blanked out before looking for numbers: on a
 * delivery note "08-12-2026 10:24" otherwise reads as 0812202610.
 */
const DATE_OR_TIME =
  /\b\d{1,2}[/.\-]\d{1,2}[/.\-](?:\d{4}|\d{2})\b|\b\d{1,2}:\d{2}(?::\d{2})?\b/g;

/** Valid Vietnamese numbers in a line, normalised, without duplicates. */
export function extractPhones(line: string): string[] {
  const found: string[] = [];
  for (const piece of line
    .replace(DATE_OR_TIME, " ")
    .split(NUMBER_DELIMITERS)) {
    for (const candidate of piece.match(PHONE_CANDIDATE) ?? []) {
      for (const phone of splitRunTogether(normalisePhone(candidate))) {
        if (!found.includes(phone)) found.push(phone);
      }
    }
  }
  return found;
}

/**
 * Labels printed beside a number ("ĐT:", "Hotline", "Số điện thoại"),
 * peeled off so the name left beside it is clean. Whole phrases, compared
 * without accents, so "ĐT" and "Điện thoại" match as well as "DT" — but a
 * lone "Đông" or "Nhàn" is a name, not half of "di động".
 */
const PHONE_LABELS = [
  "so dien thoai",
  "dien thoai",
  "di dong",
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
].map((label) => label.split(" "));

/**
 * Text folded for matching, one character for one character: no accents,
 * "đ" → "d", lower case. Same length as the NFC input, so a match found in
 * the folded text can be cut out of the original.
 */
function fold(text: string): string {
  return Array.from(text, (ch) => {
    const f = normaliseForSearch(ch);
    return f.length === ch.length ? f : ch;
  }).join("");
}

/** Matched at the start of a line, on folded text; the value follows. */
const LEAD = String.raw`^[^a-z0-9]*`;
const SEP = String.raw`\s*[:.\-–]?\s*`;

/**
 * "Deliver to:", "Ship to Name", "Giao đến" — on a delivery note this names
 * the place the rider is going, which is the company to create. It wins
 * over any other company-looking line (the billing company, the sender).
 */
const SHIP_TO_LABEL = new RegExp(
  `${LEAD}(?:d?eliver(?:y)?\\s*to|ship(?:ped)?\\s*to(?:\\s*name)?|consignee(?:\\s*name)?|giao\\s*(?:den|toi|cho)|noi\\s*nhan|don\\s*vi\\s*nhan)\\b${SEP}`,
);
/** "Company Name", and the misreads OCR makes of it. */
const COMPANY_LABEL = new RegExp(
  `${LEAD}(?:co[a-z]{0,2}pa[a-z]?y(?:\\s*name)?|ten\\s*cong\\s*ty|customer\\s*name)\\b${SEP}`,
);
/** "Địa chỉ:", "Shipping Address", "ĐC:" — short forms need a separator. */
const ADDRESS_LABEL = new RegExp(
  `${LEAD}(?:(?:(?:shipping|delivery|ship\\s*to)\\s*)?address|shipping|addr|dia\\s*chi(?:\\s*giao\\s*hang)?)\\b${SEP}|${LEAD}(?:d\\/c|dc)\\s*[:.\\-–]\\s*`,
);
/** "Sample Requester", "Attn:", "Người nhận" — a person, not a place. */
const CONTACT_LABEL = new RegExp(
  `${LEAD}(?:(?:sample\\s*)?requeste?r?(?:\\s*mobile)?|attn|attention|contact(?:\\s*person)?|nguoi\\s*(?:nhan|lien\\s*he)|lien\\s*he|receiver|recipient)\\b${SEP}`,
);

/** The line with a leading label removed, or null when none matched. */
function afterLabel(line: string, label: RegExp): string | null {
  const text = line.normalize("NFC");
  const m = label.exec(fold(text));
  return m ? text.slice(m[0].length).trim() : null;
}

const meaningful = (s: string) => (s.match(/[\p{L}\p{N}]/gu) ?? []).length;

const COMPANY_HINT =
  /\b(?:cong ty|cty|tnhh|co\.?,?\s*ltd|ltd|limited|corp|corporation|jsc|co phan|inc|group|vina)\b/;
const ADDRESS_HINT =
  /\b(?:dia chi|d\/c|dc|phuong|p\.|quan|q\.|huyen|tinh|tp\.?|thanh pho|ho chi minh|hcm|kcn|khu cong nghiep|duong|so nha|lo|tang|lau|toa nha|khu pho|kp|ap|xa|thi tran|hem|ngo|ward|district|province|street|road|viet nam|vietnam)\b/;
/** "215/34 Dương…", "12A-14 Lê Lợi": a house number before a word. */
const HOUSE_NUMBER = /^\s*\d+[a-z]?(?:[/\-]\d+[a-z]?)+\s+\p{L}/u;
/** Roles, anywhere in the line ("Chị Lan - Kế toán"). */
const ROLE_HINT =
  /\b(?:giam doc|director|manager|ke toan|thu kho|bao ve|truong phong|nhan vien|sales)\b/;
/**
 * A form of address opening the line, matched WITH accents: folded, "ánh
 * xanh" in a remark reads as "anh" and "CHỈ MAY" (sewing thread) as "chị".
 */
const HONORIFIC = /^(?:anh|chị|cô|chú|bà|ông|mr|mrs|ms|phòng)\s/iu;

/**
 * A first guess at what a line is, so most rows arrive already set. Only a
 * suggestion: the rider sees every line and changes whatever is wrong.
 * Checked in this order because a company line can mention "Việt Nam" and a
 * name line can carry a number. A printed label ("Ship to", "Shipping
 * Address", "Requester") decides before any word inside the value does; a
 * label standing alone on its line is left out.
 */
export function guessField(line: string): LineField {
  if (extractPhones(line).length > 0) return "phone";

  const labelled: [RegExp, LineField][] = [
    [SHIP_TO_LABEL, "company"],
    [COMPANY_LABEL, "company"],
    [ADDRESS_LABEL, "address"],
    [CONTACT_LABEL, "contactName"],
  ];
  for (const [label, field] of labelled) {
    const value = afterLabel(line, label);
    if (value !== null) return meaningful(value) >= 2 ? field : "ignore";
  }

  const plain = normaliseForSearch(line);
  if (COMPANY_HINT.test(plain)) return "company";
  // One word ("Vietnam" from "Country of Export") is not an address.
  const words = plain.split(/\s+/).filter((w) => /[a-z0-9]/.test(w)).length;
  if (words >= 2 && (ADDRESS_HINT.test(plain) || HOUSE_NUMBER.test(plain)))
    return "address";
  if (HONORIFIC.test(line.normalize("NFC").trim()) || ROLE_HINT.test(plain))
    return "contactName";
  return "ignore";
}

/**
 * Guesses for every line of one photo. Like `guessField`, plus one rule that
 * needs the whole page: when a line says where the parcel goes ("Deliver
 * to …"), that is the company, and other company-looking lines (the
 * customer's head office, the sender) are left unassigned.
 */
export function guessFields(lines: string[]): LineField[] {
  const fields = lines.map(guessField);
  const shipTo = new Set<number>();

  // "Ship to" alone on its line (the value sat too far right to join it):
  // the next line that says something is the place.
  for (let i = 0; i < lines.length - 1; i++) {
    const value = afterLabel(lines[i], SHIP_TO_LABEL);
    if (value === null || meaningful(value) >= 2) continue;
    const next = i + 1;
    if (fields[next] === "ignore" && meaningful(lines[next]) >= 4) {
      fields[next] = "company";
      shipTo.add(next);
    }
  }
  lines.forEach((l, i) => {
    if (fields[i] === "company" && afterLabel(l, SHIP_TO_LABEL) !== null)
      shipTo.add(i);
  });
  if (shipTo.size === 0) return fields;
  return fields.map((f, i) =>
    f === "company" && !shipTo.has(i) ? "ignore" : f,
  );
}

export type ScannedLine = { text: string; field: LineField };

export type ScanResult = {
  displayName: string | null;
  address: string | null;
  note: string | null;
  contacts: { contactName: string; phone: string }[];
};

/**
 * A short run ending in a colon at the start of a line: a label, even one OCR
 * mangled past recognising ("l- ver te: VP CÔNG TY…" for "Deliver to:").
 */
const UNKNOWN_LABEL = /^[^:]{1,14}:\s*/u;

/** The value of a line once any of these leading labels is cut off. */
function withoutLabel(
  line: string,
  labels: RegExp[],
  { unknown = false } = {},
): string {
  for (const label of labels) {
    const value = afterLabel(line, label);
    if (value !== null) return value;
  }
  if (unknown) {
    const m = UNKNOWN_LABEL.exec(line.trim());
    if (m) {
      const rest = line.trim().slice(m[0].length);
      const head = normaliseForSearch(m[0]);
      // Only when the colon is not inside the value itself: "CÔNG TY ABC:
      // CHI NHÁNH 2" and "Lô B: KCN…" keep their heads.
      if (
        meaningful(rest) >= 2 &&
        meaningful(m[0]) <= 10 &&
        !COMPANY_HINT.test(head) &&
        !ADDRESS_HINT.test(head)
      )
        return rest.trim();
    }
  }
  return line.trim();
}

/**
 * What is left of a phone line once its numbers and labels are gone. Label
 * words are only peeled off the ends ("ĐT: … ", "… - Mobile"), so a name
 * that happens to spell one ("Đông", "Nhàn") survives in the middle.
 */
function nameBesidePhones(line: string): string {
  const words = withoutLabel(
    line.replace(DATE_OR_TIME, " ").replace(PHONE_CANDIDATE, " "),
    [CONTACT_LABEL],
  )
    .replace(/[|:;,\-–—/()]+/g, " ")
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word));
  const plain = (word: string) =>
    normaliseForSearch(word).replace(/[^a-z]/g, "");
  const isLabelAt = (label: string[], from: number) =>
    from >= 0 &&
    from + label.length <= words.length &&
    label.every((part, k) => plain(words[from + k]) === part);

  for (;;) {
    const head = PHONE_LABELS.find((l) => isLabelAt(l, 0));
    if (!head) break;
    words.splice(0, head.length);
  }
  for (;;) {
    const tail = PHONE_LABELS.find((l) =>
      isLabelAt(l, words.length - l.length),
    );
    if (!tail) break;
    words.splice(words.length - tail.length);
  }
  return words.join(" ").trim();
}

/** Trailing commas and dots off an address piece, so joins stay clean. */
const trimTrailingPunctuation = (s: string) => s.replace(/[\s,.;]+$/u, "");

/**
 * A piece ending in a unit word ("…, Phường" + "Thạnh Mỹ Tây, …") is one
 * address wrapped onto the next line: joined with a space, not a comma.
 */
const ENDS_WITH_UNIT =
  /\b(?:phuong|quan|duong|huyen|tinh|thanh pho|tp|so|xa|thi xa|thi tran|ap|khu pho|lo|kcn|tang|toa nha)$/;

function joinAddress(pieces: string[]): string {
  let out = "";
  for (const piece of pieces) {
    if (!out) out = piece;
    else
      out += ENDS_WITH_UNIT.test(normaliseForSearch(out))
        ? ` ${piece}`
        : `, ${piece}`;
  }
  return out;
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

  const company = pick("company")
    .map((l) =>
      withoutLabel(l, [SHIP_TO_LABEL, COMPANY_LABEL], { unknown: true }),
    )
    .join(" ")
    .trim();
  const address = joinAddress(
    pick("address")
      .map((l) =>
        trimTrailingPunctuation(
          withoutLabel(l, [ADDRESS_LABEL], { unknown: true }),
        ),
      )
      .filter(Boolean),
  );
  const note = pick("note").join("\n").trim();

  const contacts: { contactName: string; phone: string }[] = [];
  const pendingNames: string[] = [];

  for (const line of lines) {
    if (line.field === "contactName") {
      const name = withoutLabel(line.text, [CONTACT_LABEL]);
      if (name) pendingNames.push(name);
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
