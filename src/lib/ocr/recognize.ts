import type { Worker } from "tesseract.js";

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
  /** "loading" while the engine and language data arrive, then "reading". */
  stage: "loading" | "reading";
  /** 0..1 within the stage. */
  progress: number;
};

let workerPromise: Promise<Worker> | null = null;
let listener: ((p: OcrProgress) => void) | null = null;

function getWorker(): Promise<Worker> {
  if (!workerPromise) {
    const base = new URL("/ocr/", window.location.origin).href;
    workerPromise = import("tesseract.js").then((mod) => {
      // The package is CommonJS; bundlers expose it either way.
      const T = "default" in mod ? mod.default : mod;
      return T.createWorker("vie", T.OEM.LSTM_ONLY, {
        workerPath: `${base}engine/worker.min.js`,
        // A directory: Tesseract picks the build this browser can run.
        corePath: `${base}engine/`,
        langPath: `${base}lang`,
        gzip: true,
        logger: (m) =>
          listener?.({
            stage: m.status === "recognizing text" ? "reading" : "loading",
            progress: m.progress,
          }),
      });
    });
    // A failed start (offline on the first scan) must not stick.
    workerPromise.catch(() => {
      workerPromise = null;
    });
  }
  return workerPromise;
}

/** The text Tesseract reads off the image, lines separated by "\n". */
export async function readTextFromImage(
  image: Blob,
  onProgress?: (p: OcrProgress) => void,
): Promise<string> {
  listener = onProgress ?? null;
  try {
    const worker = await getWorker();
    const { data } = await worker.recognize(image);
    return data.text;
  } finally {
    listener = null;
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
