import { describe, expect, it } from "vitest";
import {
  buildScanResult,
  copyTextFor,
  extractPhones,
  guessField,
  splitOcrLines,
} from "./card-text";

describe("splitOcrLines", () => {
  it("trims, collapses spaces and drops OCR dust", () => {
    expect(
      splitOcrLines("  CÔNG TY  ABC \n\n | \n—\nĐT: 0901 234 567\r\n a \n"),
    ).toEqual(["CÔNG TY ABC", "ĐT: 0901 234 567"]);
  });
});

describe("extractPhones", () => {
  it("reads numbers written with spaces, dots, dashes and brackets", () => {
    expect(extractPhones("ĐT: 0901 234 567")).toEqual(["0901234567"]);
    expect(extractPhones("090.123.4567")).toEqual(["0901234567"]);
    expect(extractPhones("Tel (028) 3812 3456")).toEqual(["02838123456"]);
    expect(extractPhones("+84 90 123 4567")).toEqual(["+84901234567"]);
  });

  it("finds two numbers on one line, without duplicates", () => {
    expect(extractPhones("0901234567 - 0912 345 678 - 0901234567")).toEqual([
      "0901234567",
      "0912345678",
    ]);
  });

  it("splits two numbers separated by a single space", () => {
    expect(extractPhones("0901234567 0912345678")).toEqual([
      "0901234567",
      "0912345678",
    ]);
  });

  it("ignores digit runs that are not Vietnamese phone numbers", () => {
    expect(extractPhones("Mã số thuế: 0312345")).toEqual([]);
    expect(extractPhones("Lô 1-8, khu A1/1-3")).toEqual([]);
  });
});

describe("guessField", () => {
  it("spots phones first", () => {
    expect(guessField("Anh Hùng 0901 234 567")).toBe("phone");
  });

  it("spots company names with or without accents", () => {
    expect(guessField("CÔNG TY TNHH SAO MAI")).toBe("company");
    expect(guessField("Sao Mai Co., Ltd")).toBe("company");
  });

  it("spots addresses", () => {
    expect(guessField("Lô 12, KCN Tân Uyên, Bình Dương")).toBe("address");
    expect(guessField("Địa chỉ: 285 Cách Mạng Tháng 8")).toBe("address");
  });

  it("spots people and roles", () => {
    expect(guessField("Chị Lan - Kế toán")).toBe("contactName");
  });

  it("leaves anything else for the rider to decide", () => {
    expect(guessField("Uy tín - Chất lượng")).toBe("ignore");
  });
});

describe("buildScanResult", () => {
  it("joins the assigned lines into company, address and note", () => {
    const r = buildScanResult([
      { text: "CÔNG TY TNHH", field: "company" },
      { text: "SAO MAI", field: "company" },
      { text: "Lô 12, KCN Tân Uyên", field: "address" },
      { text: "Bình Dương", field: "address" },
      { text: "Giao cổng sau", field: "note" },
      { text: "Slogan", field: "ignore" },
    ]);
    expect(r).toEqual({
      displayName: "CÔNG TY TNHH SAO MAI",
      address: "Lô 12, KCN Tân Uyên, Bình Dương",
      note: "Giao cổng sau",
      contacts: [],
    });
  });

  it("names a phone from the text beside it", () => {
    const r = buildScanResult([
      { text: "Anh Hùng - ĐT: 0901 234 567", field: "phone" },
    ]);
    expect(r.contacts).toEqual([
      { contactName: "Anh Hùng", phone: "0901234567" },
    ]);
  });

  it("gives a name line to the next phone without a name", () => {
    const r = buildScanResult([
      { text: "Chị Lan", field: "contactName" },
      { text: "0912 345 678", field: "phone" },
      { text: "Bảo vệ", field: "contactName" },
    ]);
    expect(r.contacts).toEqual([
      { contactName: "Chị Lan", phone: "0912345678" },
      { contactName: "Bảo vệ", phone: "" },
    ]);
  });

  it("makes one contact per number on a line", () => {
    const r = buildScanResult([
      { text: "Hotline: 0901234567 / 0912345678", field: "phone" },
    ]);
    expect(r.contacts.map((c) => c.phone)).toEqual([
      "0901234567",
      "0912345678",
    ]);
  });

  it("keeps a line marked as phone but with no valid number, for fixing", () => {
    const r = buildScanResult([{ text: "ĐT: 09O1 23", field: "phone" }]);
    expect(r.contacts).toEqual([{ contactName: "ĐT: 09O1 23", phone: "" }]);
  });

  it("drops the label printed before an address", () => {
    for (const text of [
      "Địa chỉ: Lô 5",
      "ĐC: Lô 5",
      "Đ/c - Lô 5",
      "Address: Lô 5",
    ]) {
      expect(buildScanResult([{ text, field: "address" }]).address).toBe(
        "Lô 5",
      );
    }
  });

  it("returns nulls when nothing was assigned", () => {
    expect(buildScanResult([{ text: "abc", field: "ignore" }])).toEqual({
      displayName: null,
      address: null,
      note: null,
      contacts: [],
    });
  });
});

describe("copyTextFor", () => {
  it("copies just the number from a line holding one phone", () => {
    expect(copyTextFor("Anh Hùng - 0901 234 567")).toBe("0901234567");
  });

  it("copies the whole line otherwise", () => {
    expect(copyTextFor("Lô 12, KCN Tân Uyên")).toBe("Lô 12, KCN Tân Uyên");
  });
});

describe("a real OCR read of a Vietnamese business card", () => {
  // Tesseract.js output for a test card, read with the committed
  // public/ocr/lang/vie.traineddata.gz (13/12/2026), blank lines included.
  const ocr = `CÔNG TY TNHH THƯƠNG MẠI SAO MAI
Địa chỉ: Lô 12, KCN Tân Uyên, Bình Dương

Anh Nguyễn Văn Hùng - Trưởng kho

ĐT: 0901 234 567 - 0912.345.678

Hotline: (028) 3812 3456

Giao hàng từ thứ 2 đến thứ 7
`;

  it("guesses a field for every line the way a rider would", () => {
    const lines = splitOcrLines(ocr);
    expect(lines.map((l) => [l, guessField(l)])).toEqual([
      ["CÔNG TY TNHH THƯƠNG MẠI SAO MAI", "company"],
      ["Địa chỉ: Lô 12, KCN Tân Uyên, Bình Dương", "address"],
      ["Anh Nguyễn Văn Hùng - Trưởng kho", "contactName"],
      ["ĐT: 0901 234 567 - 0912.345.678", "phone"],
      ["Hotline: (028) 3812 3456", "phone"],
      ["Giao hàng từ thứ 2 đến thứ 7", "ignore"],
    ]);
  });

  it("builds the company from the guesses plus the rider marking the note", () => {
    const lines = splitOcrLines(ocr).map((text) => ({
      text,
      field: text.startsWith("Giao") ? ("note" as const) : guessField(text),
    }));
    expect(buildScanResult(lines)).toEqual({
      displayName: "CÔNG TY TNHH THƯƠNG MẠI SAO MAI",
      address: "Lô 12, KCN Tân Uyên, Bình Dương",
      note: "Giao hàng từ thứ 2 đến thứ 7",
      contacts: [
        {
          contactName: "Anh Nguyễn Văn Hùng - Trưởng kho",
          phone: "0901234567",
        },
        { contactName: "", phone: "0912345678" },
        { contactName: "", phone: "02838123456" },
      ],
    });
  });
});
