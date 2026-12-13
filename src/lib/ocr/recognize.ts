import type { Worker } from "tesseract.js";
import { UndecodableImageError } from "@/lib/images/compress";
import { cropToPixels, type CropBox } from "./crop";
import type { Box } from "./boxes";
import {
  blockLines,
  mergeReads,
  wordsToLines,
  type OcrLine,
  type OcrWord,
} from "./layout";
import {
  binarize,
  estimateSkew,
  fillRgba,
  readingScale,
  removeRules,
  SECOND_READ_SCALE,
  rotatedSize,
  rotationMatrix,
  type Rotation,
} from "./preprocess";

/**
 * Reading the text off a photo, on the phone, with Tesseract.js — no AI and
 * no third-party service (CLAUDE.md §2). Browser only.
 *
 * Every file comes from our own site: the worker and WASM core are copied
 * from node_modules into public/ocr/engine on install
 * (scripts/copy-ocr-assets.mjs), and the Vietnamese language data — the
 * standard tessdata model, the owner's pick over the smaller "fast" one for
 * better accents — is committed gzipped in public/ocr/lang. The browser keeps
 * that ~4MB download in IndexedDB after the first scan.
 */

export type OcrProgress = {
  /** "preparing" while the photo is cleaned up, "loading" while the engine
   * and language data arrive, then "reading". */
  stage: "preparing" | "loading" | "reading";
  /** 0..1 within the stage. */
  progress: number;
};

let workerPromise: Promise<Worker> | null = null;
let listener: ((p: OcrProgress) => void) | null = null;
/** Which part of the reading bar the current pass fills: [from, to). */
let span: [number, number] = [0, 1];

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    const base = new URL("/ocr/", window.location.origin).href;
    workerPromise = import("tesseract.js").then(async (mod) => {
      // The package is CommonJS; bundlers expose it either way.
      const T = "default" in mod ? mod.default : mod;
      const worker = await T.createWorker("vie", T.OEM.LSTM_ONLY, {
        workerPath: `${base}engine/worker.min.js`,
        // A directory: Tesseract picks the build this browser can run.
        corePath: `${base}engine/`,
        langPath: `${base}lang`,
        gzip: true,
        logger: (m) =>
          listener?.({
            stage: m.status === "recognizing text" ? "reading" : "loading",
            progress:
              m.status === "recognizing text"
                ? span[0] + (span[1] - span[0]) * m.progress
                : m.progress,
          }),
      });
      // Sparse text: find print anywhere, not just in tidy paragraphs. On a
      // delivery note — a table, two columns, a QR code — the default page
      // mode skipped most of the values the rider needs.
      await worker.setParameters({
        tessedit_pageseg_mode: T.PSM.SPARSE_TEXT,
      });
      return worker;
    });
    // A failed start (offline on the first scan) must not stick.
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/**
 * Decodes the picked photo, upright as the phone took it. Throws
 * UndecodableImageError for what the browser cannot open (HEIC outside
 * Safari), with instructions.
 */
export async function loadPhoto(file: Blob): Promise<ImageBitmap> {
  try {
    // iPhone photos carry EXIF orientation 6; without this they come out
    // lying on their side.
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new UndecodableImageError();
  }
}

export type ReadResult = {
  lines: OcrLine[];
  /**
   * The framed, straightened photo exactly as it was read, so each line's
   * box lands on its print when drawn over it.
   */
  image: {
    blob: Blob;
    /** The same picture, kept decoded for reading a framed region again. */
    bitmap: ImageBitmap;
    width: number;
    height: number;
  } | null;
};

/** Straightening below this is noise, not tilt. */
const MIN_SKEW_DEG = 0.5;

/**
 * Reads the framed part of the photo into lines.
 *
 * The frame is cut from the full-size photo (no 1600px shrink first — small
 * print needs every pixel), scaled to reading size, turned black and white
 * against its own surroundings, straightened, stripped of table borders, and
 * only then handed to Tesseract. Each step was measured on the owner's
 * sample delivery notes; see preprocess.ts.
 */
export async function readPhoto(
  photo: ImageBitmap,
  rotation: Rotation,
  crop: CropBox,
  onProgress?: (p: OcrProgress) => void,
): Promise<ReadResult> {
  onProgress?.({ stage: "preparing", progress: 0 });
  // Let the progress line paint before the pixel work holds the thread.
  await new Promise((r) => setTimeout(r, 30));

  const turned = rotatedSize(photo.width, photo.height, rotation);
  const frame = cropToPixels(crop, turned.width, turned.height);
  const scale = readingScale(frame.width, frame.height);
  const width = Math.round(frame.width * scale);
  const height = Math.round(frame.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");

  // Browsers shrink with plain bilinear by default, which aliases small
  // print into mush at the 0.4× read and when a 12MP photo comes down to
  // reading size.
  ctx.imageSmoothingQuality = "high";
  const draw = (skewDeg: number) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    // Straighten about the centre, then frame, then the quarter turn.
    ctx.translate(width / 2, height / 2);
    ctx.rotate((-skewDeg * Math.PI) / 180);
    ctx.translate(-width / 2, -height / 2);
    ctx.transform(scale, 0, 0, scale, -frame.x * scale, -frame.y * scale);
    ctx.transform(...rotationMatrix(rotation, photo.width, photo.height));
    ctx.drawImage(photo, 0, 0);
    return ctx.getImageData(0, 0, width, height);
  };

  let image = draw(0);
  let bin = binarize(image.data, width, height);
  const skew = estimateSkew(bin, width, height);
  if (Math.abs(skew) >= MIN_SKEW_DEG) {
    image = draw(skew);
    bin = binarize(image.data, width, height);
  }
  // Taken after straightening: the boxes Tesseract returns are on this.
  const preview = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.75),
  );
  const straightened = await createImageBitmap(canvas);

  // The smaller copy for the second read, taken while the canvas still
  // holds the straightened colour photo.
  const small = document.createElement("canvas");
  small.width = Math.max(1, Math.round(width * SECOND_READ_SCALE));
  small.height = Math.max(1, Math.round(height * SECOND_READ_SCALE));
  const smallCtx = small.getContext("2d", { willReadFrequently: true });
  if (!smallCtx) throw new Error("canvas");
  smallCtx.imageSmoothingQuality = "high";
  smallCtx.drawImage(canvas, 0, 0, small.width, small.height);
  toBlackAndWhite(smallCtx, small.width, small.height);

  fillRgba(removeRules(bin, width, height), image.data);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.putImageData(image, 0, 0);

  listener = onProgress ?? null;
  try {
    const worker = await getWorker();
    span = [0, 0.7];
    const full = await readWords(worker, canvas, 1);
    span = [0.7, 1];
    const reduced = await readWords(worker, small, width / small.width);
    if (!preview) straightened.close();
    return {
      lines: wordsToLines(mergeReads(full, reduced)),
      image: preview
        ? { blob: preview, bitmap: straightened, width, height }
        : null,
    };
  } finally {
    listener = null;
    span = [0, 1];
    for (const c of [canvas, small]) {
      c.width = 0;
      c.height = 0;
    }
  }
}

function toBlackAndWhite(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  const image = ctx.getImageData(0, 0, width, height);
  const bin = removeRules(binarize(image.data, width, height), width, height);
  fillRgba(bin, image.data);
  ctx.putImageData(image, 0, 0);
}

/** Every word Tesseract finds, boxes multiplied by `scale`. */
async function readWords(
  worker: Worker,
  canvas: HTMLCanvasElement,
  scale: number,
): Promise<OcrWord[]> {
  const { data } = await worker.recognize(canvas, {}, { blocks: true });
  const words: OcrWord[] = [];
  for (const block of data.blocks ?? [])
    for (const paragraph of block.paragraphs)
      for (const line of paragraph.lines)
        for (const word of line.words)
          words.push({
            text: word.text,
            confidence: word.confidence,
            x0: word.bbox.x0 * scale,
            y0: word.bbox.y0 * scale,
            x1: word.bbox.x1 * scale,
            y1: word.bbox.y1 * scale,
          });
  return words;
}

/**
 * Reads again just the region the rider framed on the straightened photo.
 *
 * The whole-photo read misses words now and then — "…MAY CH" for "…MAY CHÂU
 * SƠN", an address without its house number. Framed by hand, at the same
 * size and in colour, with Tesseract reading one block instead of hunting
 * for sparse text, both came back whole (owner's photo, 13/12/2026). Boxes
 * come back in the photo's pixels, like the first read's.
 */
export async function readRegion(
  bitmap: ImageBitmap,
  region: Box,
): Promise<OcrLine[]> {
  const x = Math.floor(region.x0);
  const y = Math.floor(region.y0);
  const width = Math.max(1, Math.ceil(region.x1) - x);
  const height = Math.max(1, Math.ceil(region.y1) - y);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, x, y, width, height, 0, 0, width, height);

  const worker = await getWorker();
  const T = await import("tesseract.js").then((m) =>
    "default" in m ? m.default : m,
  );
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: T.PSM.SINGLE_BLOCK,
    });
    const { data } = await worker.recognize(canvas, {}, { blocks: true });
    const lines: { words: OcrWord[] }[] = [];
    for (const block of data.blocks ?? [])
      for (const paragraph of block.paragraphs)
        for (const line of paragraph.lines)
          lines.push({
            words: line.words.map((word) => ({
              text: word.text,
              confidence: word.confidence,
              x0: word.bbox.x0 + x,
              y0: word.bbox.y0 + y,
              x1: word.bbox.x1 + x,
              y1: word.bbox.y1 + y,
            })),
          });
    return blockLines(lines);
  } finally {
    await worker.setParameters({ tessedit_pageseg_mode: T.PSM.SPARSE_TEXT });
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Frees the engine's memory (tens of MB) once the scan screen closes. */
export async function releaseOcr(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (!pending) return;
  try {
    await (await pending).terminate();
  } catch {
    // It never started; nothing to free.
  }
}
