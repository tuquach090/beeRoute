import { describe, expect, it } from "vitest";
import {
  buildScanResult,
  copyTextFor,
  extractPhones,
  guessField,
  guessFields,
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

  it("never reads a date or a clock time as a number", () => {
    expect(extractPhones("08-12-2026 10:24")).toEqual([]);
    expect(extractPhones("Packing Date: 12.12.2026")).toEqual([]);
    expect(extractPhones("01/02/26 0901234567")).toEqual(["0901234567"]);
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

  it("reads the labels printed on delivery notes", () => {
    expect(guessField("Deliver to: VP CÔNG TY TNHH MAY HOÀNG LONG")).toBe(
      "company",
    );
    expect(guessField("Ship to VP SAKURA TAN BINH")).toBe("company");
    expect(guessField("Company Name SAKURA GARMENT")).toBe("company");
    expect(guessField("Shipping Address Thạnh Mỹ Tây")).toBe("address");
    expect(guessField("Người nhận: Nguyễn Lan")).toBe("contactName");
  });

  it("leaves a label alone on its line unassigned", () => {
    for (const label of ["Address", "Shipping", "Requeste", "Ship to"]) {
      expect(guessField(label)).toBe("ignore");
    }
  });

  it("does not take accented words for a form of address", () => {
    expect(guessField("màu brown nhưng ánh xanh quá")).toBe("ignore");
    expect(guessField("CHỈ MAY ASTRA 180T18 5000M")).toBe("ignore");
    expect(guessField("Ánh vẫn quá xanh")).toBe("ignore");
  });

  it("needs more than one word to call a line an address", () => {
    expect(guessField("Vietnam")).toBe("ignore");
    expect(guessField("215/34 Dương Phan Huy Ích")).toBe("address");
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

  it("drops delivery-note labels from the values", () => {
    const r = buildScanResult([
      { text: "Deliver to: VP CÔNG TY TNHH MAY HOÀNG LONG", field: "company" },
      { text: "Shipping Address: Số 6 Lê Văn Sỹ", field: "address" },
      { text: "Sample Requester: Mai Hoa", field: "contactName" },
      { text: "Requester Mobile 0786 123 450", field: "phone" },
    ]);
    expect(r.displayName).toBe("VP CÔNG TY TNHH MAY HOÀNG LONG");
    expect(r.address).toBe("Số 6 Lê Văn Sỹ");
    expect(r.contacts).toEqual([
      { contactName: "Mai Hoa", phone: "0786123450" },
    ]);
  });

  it("joins an address wrapped after a unit word with a space", () => {
    const r = buildScanResult([
      { text: "Số 6 Đường Lê Văn Sỹ, Phường", field: "address" },
      { text: "Thạnh Mỹ Tây, TP. Hồ Chí Minh.", field: "address" },
    ]);
    expect(r.address).toBe(
      "Số 6 Đường Lê Văn Sỹ, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh",
    );
  });

  it("keeps a name that happens to spell a label word", () => {
    const r = buildScanResult([
      { text: "ĐT: Chị Đông 0901234567", field: "phone" },
    ]);
    expect(r.contacts).toEqual([
      { contactName: "Chị Đông", phone: "0901234567" },
    ]);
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

describe("real reads of the owner's sample delivery notes", () => {
  // Clear lines out of the full pipeline (frame → clean-up → sparse-text
  // read → wordsToLines) on two photos the owner took (13/12/2026): a thread
  // sampling note in a bag on a carpet, and a packing label photographed
  // sideways on a motorbike seat. OCR slips kept as they came out.
  const samplingNote = [
    "Free of Charge",
    "ShopThreadCo sampling Delivery Note",
    "Order No.",
    "Sample",
    "Requeste Mai Hoa 0786123450",
    "08-12-2026 10.24",
    "Creation Date 8: Time",
    "Requeste",
    "ThreadCo Customer Service",
    "r Mobile",
    "Cornpany SAKURA GARMENT LTD (VNS0)",
    "Name",
    "0| Buyer/Brand",
    "Account 512840",
    "l 'Primary Light Source",
    "Ship to Vĩ SAKURA TẤN BÌNH",
    "ñ Secondary Light Source",
    "Tô a nhà Lotus Tower, Số 6 Dường Lê Văn Sỹ, Phường",
    "Shipping Thạnh Mỹ Tây, Thành Phó Hồ Chỉ Minh, Việt Nam VN V N 00000",
    "3rd Light Source",
    "Address",
    "CODE 8RAND/ SIZE- COMMENTS/REMARKS",
    "¡56 mẫu đưới ánh đèn văn phòng,",
    "màu brown nhưng ánh xanh quả",
    "nhiều, cần chỉ brown ảnh đỏ để tiệp",
    "12-12-2026",
    "ECOVERDE/120 với màu vải gốc( Lab đã nhuộm 2",
    "08:47",
    "lần code XB10F( quá xanh), lần 2",
    "code XC20T( ánh vẫn quá xanh)",
  ];

  it("picks the ship-to place, the requester's number and the address", () => {
    const fields = guessFields(samplingNote);
    const assigned = samplingNote
      .map((text, i) => [text, fields[i]])
      .filter(([, f]) => f !== "ignore");
    expect(assigned).toEqual([
      ["Requeste Mai Hoa 0786123450", "phone"],
      // The billing company is left out: the parcel goes to the ship-to.
      ["Ship to Vĩ SAKURA TẤN BÌNH", "company"],
      ["Tô a nhà Lotus Tower, Số 6 Dường Lê Văn Sỹ, Phường", "address"],
      [
        "Shipping Thạnh Mỹ Tây, Thành Phó Hồ Chỉ Minh, Việt Nam VN V N 00000",
        "address",
      ],
    ]);
    expect(
      buildScanResult(
        samplingNote.map((text, i) => ({ text, field: fields[i] })),
      ),
    ).toEqual({
      displayName: "Vĩ SAKURA TẤN BÌNH",
      address:
        "Tô a nhà Lotus Tower, Số 6 Dường Lê Văn Sỹ, Phường Thạnh Mỹ Tây, Thành Phó Hồ Chỉ Minh, Việt Nam VN V N 00000",
      note: null,
      contacts: [{ contactName: "Mai Hoa", phone: "0786123450" }],
    });
  });

  const label = [
    "carton: 00001",
    "Packing List: 2001 000111 Packing Date: 12.12.2026 Delivery: 6050001234",
    "o:VP CÔNG TY",
    "215/34 Dương Phan Huy Ích, Phường An Nhơn, Thành phố Hồ Chí Minh, Việt",
    "Material Description",
    "Quantity",
    "PO Number",
    "CHÍ MAY ASTRA 180718 5000M 8754180-NATRL",
    "PS41230987",
    "TOTAL QUANTITY",
    "1.000",
    "Vietnam",
  ];

  it("finds the company and the address on a packing label", () => {
    const fields = guessFields(label);
    expect(
      label
        .map((text, i) => [text, fields[i]])
        .filter(([, f]) => f !== "ignore"),
    ).toEqual([
      ["o:VP CÔNG TY", "company"],
      [
        "215/34 Dương Phan Huy Ích, Phường An Nhơn, Thành phố Hồ Chí Minh, Việt",
        "address",
      ],
    ]);
  });

  it("takes the line after a lone 'Ship to' as the place", () => {
    expect(
      guessFields([
        "Cormpany SAKURA GARMENT LTD (VN50)",
        "Ship to",
        "SAKURA TẤN BÌNH",
        "Secondary Light Source",
      ]),
    ).toEqual(["ignore", "ignore", "company", "ignore"]);
  });

  it("cuts a label OCR mangled, as long as it ends in a colon", () => {
    const r = buildScanResult([
      { text: "l- ver te: VP CÔNG TY TNHH MAY HOÀNG LONG", field: "company" },
      { text: "o:VP CÔNG TY", field: "ignore" },
    ]);
    expect(r.displayName).toBe("VP CÔNG TY TNHH MAY HOÀNG LONG");
    // A colon inside the value itself is left alone.
    expect(
      buildScanResult([
        { text: "CÔNG TY ABC: CHI NHÁNH SỐ 2 BÌNH DƯƠNG", field: "company" },
      ]).displayName,
    ).toBe("CÔNG TY ABC: CHI NHÁNH SỐ 2 BÌNH DƯƠNG");
  });

  it("keeps every company line when nothing says where it ships", () => {
    expect(guessFields(["CÔNG TY TNHH", "SAO MAI LTD"])).toEqual([
      "company",
      "company",
    ]);
  });
});
