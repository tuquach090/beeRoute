/**
 * Putting the words Tesseract found back into lines the way they sit on the
 * paper. Pure, so it is tested without an engine.
 *
 * The reader runs in "sparse text" mode, which finds far more of a delivery
 * note's print than the default page mode, but hands back words in an order
 * that follows the table cells, not the rows: "Ship to" and the name beside
 * it come out as two lines. Rebuilding rows from the word boxes puts a label
 * and its value back on one line ("Ship to VP SAKURA TAN BINH"), which is
 * what the field guessing needs.
 */

export type OcrWord = {
  text: string;
  /** 0–100, Tesseract's own. */
  confidence: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

export type OcrLine = {
  text: string;
  /** Mean word confidence, weighted by length. */
  confidence: number;
  /** Probably not real text: shown folded away, not pre-assigned. */
  unclear: boolean;
  /** Where the line sits on the image that was read, in its pixels. */
  box: { x0: number; y0: number; x1: number; y1: number };
};

/** Words below this are dropped outright: glare, carpet, the bag's seam. */
const MIN_WORD_CONFIDENCE = 30;
/**
 * …unless the word is plain letters and digits, three or more: Tesseract
 * scores words it reads run together low ("HOÀNGLONG" at 27% for "HOÀNG LONG"),
 * and those are worth keeping. Junk almost always carries a symbol.
 */
const MIN_PLAIN_WORD_CONFIDENCE = 15;
const PLAIN_WORD = /^[\p{L}\p{N}]{3,}[.,:;]?$/u;
/** Lines below this are kept but folded away as unclear… */
export const CLEAR_LINE_CONFIDENCE = 65;
/** …unless they hold a real word the engine was sure of. */
const ANCHOR_LINE_CONFIDENCE = 50;
const ANCHOR_WORD = { letters: 4, confidence: 85 };
/** A horizontal gap this many line heights wide starts a new column. */
const COLUMN_GAP = 2.5;

const hasLetterOrDigit = (s: string) => /[\p{L}\p{N}]/u.test(s);

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/**
 * Words → lines, top to bottom, left to right.
 *
 * Built by chaining neighbours rather than by cutting the page into rows: a
 * word joins the line whose last word ends just left of it at the same
 * height. A photo is never perfectly straight, and over a whole row a few
 * degrees of tilt moves the far end by more than a line height, but between
 * two neighbouring words it barely moves at all. A gap wider than a few line
 * heights (a second table, a far column) starts a separate line.
 */
export function wordsToLines(words: OcrWord[]): OcrLine[] {
  const kept = words
    .map((w) => ({ ...w, text: w.text.trim() }))
    .filter(keepWord);
  if (kept.length === 0) return [];

  const lineHeight = median(kept.map(height));

  const chains: OcrWord[][] = [];
  for (const word of [...kept].sort((a, b) => a.x0 - b.x0)) {
    // Same height first. Failing that, a word that starts a value right of
    // a label in a two-line table cell ("Ship to / Name" beside
    // "VP SAKURA") sits half a line off; it still joins the label when their
    // boxes overlap vertically and nothing on its own line claimed it.
    const chain =
      nearestChain(chains, word, lineHeight, (w, last) => {
        return Math.min(height(w), height(last)) / 2;
      }) ??
      nearestChain(
        chains,
        word,
        lineHeight,
        (w, last) => (height(w) + height(last)) / 2,
        true,
      );
    if (chain) chain.push(word);
    else chains.push([word]);
  }

  // Reading order: rows top to bottom, then left to right within a row.
  // Rows are bands of chains starting at about the same height; sorting on
  // height alone would put the right half of a tilted row first.
  chains.sort((a, b) => centre(a[0]) - centre(b[0]));
  const ordered: OcrWord[][] = [];
  let band: OcrWord[][] = [];
  const flush = () => {
    ordered.push(...band.sort((a, b) => a[0].x0 - b[0].x0));
    band = [];
  };
  for (const chain of chains) {
    if (
      band.length > 0 &&
      centre(chain[0]) - centre(band[0][0]) > lineHeight * 0.6
    )
      flush();
    band.push(chain);
  }
  flush();
  return ordered.map(toLine);
}

/** Whether a word is print worth showing, not glare or dust. */
function keepWord(w: OcrWord): boolean {
  return (
    w.text !== "" &&
    hasLetterOrDigit(w.text) &&
    (w.confidence >= MIN_WORD_CONFIDENCE ||
      (w.confidence >= MIN_PLAIN_WORD_CONFIDENCE && PLAIN_WORD.test(w.text))) &&
    w.y1 > w.y0
  );
}

/**
 * Lines as Tesseract itself split them, for a region the rider framed by
 * hand: there the engine reads one block, in order, and its own lines are
 * right. Words are filtered and scored exactly as for the whole photo.
 */
export function blockLines(lines: { words: OcrWord[] }[]): OcrLine[] {
  return lines
    .map((line) =>
      line.words.map((w) => ({ ...w, text: w.text.trim() })).filter(keepWord),
    )
    .filter((words) => words.length > 0)
    .map(toLine);
}

const centre = (w: OcrWord) => (w.y0 + w.y1) / 2;
const height = (w: OcrWord) => w.y1 - w.y0;

/** The chain whose last word sits closest in height just left of `word`. */
function nearestChain(
  chains: OcrWord[][],
  word: OcrWord,
  lineHeight: number,
  maxDrift: (word: OcrWord, last: OcrWord) => number,
  strictlyRight = false,
): OcrWord[] | null {
  let best: OcrWord[] | null = null;
  let bestDrift = Infinity;
  for (const chain of chains) {
    const last = chain[chain.length - 1];
    const gap = word.x0 - last.x1;
    if (gap < (strictlyRight ? 0 : -0.5 * lineHeight)) continue;
    if (gap > COLUMN_GAP * lineHeight) continue;
    const drift = Math.abs(centre(word) - centre(last));
    if (drift >= maxDrift(word, last)) continue;
    if (drift < bestDrift) {
      best = chain;
      bestDrift = drift;
    }
  }
  return best;
}

function toLine(words: OcrWord[]): OcrLine {
  const text = words.map((w) => w.text).join(" ");
  let weight = 0;
  let total = 0;
  for (const w of words) {
    weight += w.text.length;
    total += w.confidence * w.text.length;
  }
  const confidence = weight > 0 ? total / weight : 0;
  const meaningful = (text.match(/[\p{L}\p{N}]/gu) ?? []).length;
  const anchored =
    confidence >= ANCHOR_LINE_CONFIDENCE &&
    words.some(
      (w) =>
        w.confidence >= ANCHOR_WORD.confidence &&
        (w.text.match(/\p{L}/gu) ?? []).length >= ANCHOR_WORD.letters,
    );
  return {
    text,
    confidence,
    // Height from the middle word, not the tallest: one misread speck with
    // a tall box would otherwise stretch the frame over the line above.
    box: {
      x0: Math.min(...words.map((w) => w.x0)),
      y0: median(words.map((w) => w.y0)),
      x1: Math.max(...words.map((w) => w.x1)),
      y1: median(words.map((w) => w.y1)),
    },
    unclear:
      (confidence < CLEAR_LINE_CONFIDENCE && !anchored) ||
      meaningful < 3 ||
      // Mostly symbols: "~.  —~ |" with one stray letter.
      meaningful / text.replace(/\s/g, "").length < 0.6,
  };
}

/** Share of the smaller box two words must overlap to be the same print. */
const SAME_PRINT_OVERLAP = 0.3;

function overlapShare(a: OcrWord, b: OcrWord): number {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  if (w <= 0 || h <= 0) return 0;
  const smaller = Math.min(
    (a.x1 - a.x0) * (a.y1 - a.y0),
    (b.x1 - b.x0) * (b.y1 - b.y0),
  );
  return smaller > 0 ? (w * h) / smaller : 0;
}

const meanConfidence = (words: OcrWord[]) => {
  let weight = 0;
  let total = 0;
  for (const w of words) {
    const n = Math.max(1, w.text.length);
    weight += n;
    total += w.confidence * n;
  }
  return weight > 0 ? total / weight : 0;
};

/**
 * Two reads of the same photo at different sizes, merged: wherever both
 * found print in the same place, keep the read the engine was surer of.
 *
 * Tesseract reads best when letters are a certain size. A delivery label
 * mixes small print with a heading twice as tall; at the size that suits the
 * small print, "VP CÔNG TY TNHH MAY HOÀNG LONG" came back as
 * "TNHHMAYHOÀNGLONG" at 49% — at 0.4× the size, cleanly. Merging rather than
 * just picking one read, because at 0.4× the small print breaks instead. Both reads' boxes must
 * be in the same coordinates.
 */
export function mergeReads(first: OcrWord[], second: OcrWord[]): OcrWord[] {
  // Clusters of words that overlap across the two reads.
  const all = [...first, ...second];
  const parent = all.map((_, i) => i);
  const find = (i: number): number =>
    parent[i] === i ? i : (parent[i] = find(parent[i]));
  for (let i = 0; i < first.length; i++) {
    for (let j = 0; j < second.length; j++) {
      if (overlapShare(first[i], second[j]) >= SAME_PRINT_OVERLAP) {
        parent[find(i)] = find(first.length + j);
      }
    }
  }
  const clusters = new Map<number, { a: OcrWord[]; b: OcrWord[] }>();
  all.forEach((word, i) => {
    const root = find(i);
    const c = clusters.get(root) ?? { a: [], b: [] };
    (i < first.length ? c.a : c.b).push(word);
    clusters.set(root, c);
  });

  const kept: OcrWord[] = [];
  for (const { a, b } of clusters.values()) {
    if (a.length === 0) kept.push(...b);
    else if (b.length === 0) kept.push(...a);
    // Ties go to the first read, the one at full reading size.
    else kept.push(...(meanConfidence(b) > meanConfidence(a) ? b : a));
  }
  return kept;
}
