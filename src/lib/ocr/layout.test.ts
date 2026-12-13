import { describe, expect, it } from "vitest";
import { blockLines, mergeReads, wordsToLines, type OcrWord } from "./layout";

/** A word box: text, left edge, top edge; 20px tall, 12px a letter. */
function w(text: string, x0: number, y0: number, confidence = 90): OcrWord {
  return { text, confidence, x0, y0, x1: x0 + text.length * 12, y1: y0 + 20 };
}

const texts = (words: OcrWord[]) => wordsToLines(words).map((l) => l.text);

describe("wordsToLines", () => {
  it("puts words back into lines, top to bottom, left to right", () => {
    expect(
      texts([
        w("Lan", 160, 60),
        w("Chị", 100, 60),
        w("TNHH", 220, 20),
        w("CÔNG", 100, 20),
        w("TY", 170, 20),
      ]),
    ).toEqual(["CÔNG TY TNHH", "Chị Lan"]);
  });

  it("follows a line across a tilted photo", () => {
    // 4px lower per word: by the sixth word the line has dropped a whole
    // line height, but neighbours stay level enough to chain.
    const tilted = Array.from({ length: 8 }, (_, i) =>
      w("abc", 100 + i * 50, 100 + i * 4),
    );
    const below = Array.from({ length: 8 }, (_, i) =>
      w("xyz", 100 + i * 50, 130 + i * 4),
    );
    expect(texts([...below, ...tilted])).toEqual([
      Array(8).fill("abc").join(" "),
      Array(8).fill("xyz").join(" "),
    ]);
  });

  it("keeps a value beside its label in a two-line table cell", () => {
    // "Ship to" / "Name" stacked on the left, the value centred between.
    expect(
      texts([
        w("Ship", 10, 100),
        w("to", 70, 100),
        w("Name", 10, 126),
        w("VP", 120, 113),
        w("SAKURA", 160, 113),
      ]),
    ).toEqual(["Ship to VP SAKURA", "Name"]);
  });

  it("does not join the next line of a paragraph", () => {
    // Line spacing 28px: boxes do not overlap, so no fallback join.
    expect(
      texts([
        w("một", 10, 100),
        w("hai", 60, 100),
        w("ba", 10, 128),
        w("bốn", 50, 128),
      ]),
    ).toEqual(["một hai", "ba bốn"]);
  });

  it("splits a row at a wide gap into separate lines", () => {
    expect(
      texts([w("Account", 10, 50), w("512840", 110, 50), w("Buyer", 600, 50)]),
    ).toEqual(["Account 512840", "Buyer"]);
  });

  it("drops dust and low-confidence words", () => {
    expect(
      texts([
        w("—", 10, 10),
        w("|", 40, 10),
        w("xq", 200, 200, 12),
        w("Hotline", 10, 60),
      ]),
    ).toEqual(["Hotline"]);
  });

  it("marks shaky or symbol-heavy lines as unclear", () => {
    const lines = wordsToLines([
      w("Ok", 10, 10, 95),
      w("line", 50, 10, 95),
      w("vNÍV2Ì", 10, 60, 40),
      w("~.a", 10, 110, 90),
    ]);
    expect(lines.map((l) => [l.text, l.unclear])).toEqual([
      ["Ok line", false],
      ["vNÍV2Ì", true],
      ["~.a", true],
    ]);
  });

  it("reads a tilted row left to right even when its right half sits higher", () => {
    // Two pieces of one printed row, split at a wide gap; the right piece
    // starts 6px higher because the photo is tilted.
    expect(
      texts([
        w("Sky,", 400, 94),
        w("Số", 460, 95),
        w("Tầng", 10, 100),
        w("6,", 70, 100),
      ]),
    ).toEqual(["Tầng 6,", "Sky, Số"]);
  });

  it("keeps a run-together word the engine was unsure of", () => {
    const lines = wordsToLines([
      w("VP", 10, 10, 93),
      w("CÔNG", 50, 10, 96),
      w("TNHH", 120, 10, 62),
      w("HOÀNGLONG", 190, 10, 27),
      w("~x", 10, 60, 20),
    ]);
    // Clear despite a 64% average: "CÔNG" was read at 96%.
    expect(lines.map((l) => [l.text, l.unclear])).toEqual([
      ["VP CÔNG TNHH HOÀNGLONG", false],
    ]);
  });

  it("frames a line by its words, its height not stretched by a speck", () => {
    const speck = {
      text: "ầ",
      confidence: 90,
      x0: 200,
      y0: 20,
      x1: 212,
      y1: 80,
    };
    expect(
      wordsToLines([w("Chị", 100, 60), w("Lan", 150, 60), speck])[0].box,
    ).toEqual({ x0: 100, y0: 60, x1: 212, y1: 80 });
  });

  it("returns nothing for nothing", () => {
    expect(wordsToLines([])).toEqual([]);
  });
});

describe("mergeReads", () => {
  it("keeps the surer read where both found the same print", () => {
    const full = [
      w("CÔNG", 100, 50, 94),
      w("TNHHMAYHOÀNGLONG", 170, 50, 49),
      w("0901234567", 100, 100, 95),
    ];
    const small = [
      w("CÔNG", 100, 50, 96),
      w("TNHH", 170, 50, 91),
      w("MAY", 230, 50, 93),
      w("HOÀNG", 280, 50, 84),
      w("LONG", 340, 50, 80),
      w("O9O1234567", 100, 100, 60),
    ];
    expect(texts(mergeReads(full, small))).toEqual([
      "CÔNG TNHH MAY HOÀNG LONG",
      "0901234567",
    ]);
  });

  it("keeps print only one read found", () => {
    expect(
      texts(mergeReads([w("Hotline", 10, 10)], [w("Zalo", 10, 300)])),
    ).toEqual(["Hotline", "Zalo"]);
  });
});

describe("blockLines", () => {
  it("keeps the engine's own lines, minus dust, scored the same way", () => {
    const lines = blockLines([
      { words: [w("~", 0, 0, 10), w("Ễ", 20, 0, 12)] },
      {
        words: [
          w("VP", 0, 40, 93),
          w("CÔNG", 40, 40, 96),
          w("TY", 100, 40, 90),
        ],
      },
    ]);
    expect(lines.map((l) => [l.text, l.unclear])).toEqual([
      ["VP CÔNG TY", false],
    ]);
    expect(lines[0].box).toEqual({ x0: 0, y0: 40, x1: 124, y1: 60 });
  });
});
