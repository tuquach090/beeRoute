// Copies the Tesseract.js worker and WASM cores from node_modules into
// public/ocr/engine, so the OCR on the "Tạo công ty" page loads them from our
// own site and never from a CDN (CLAUDE.md §2: no third-party services).
//
// Runs on postinstall, so it always matches the installed version and Vercel
// gets the files during its build. The copies are gitignored; the language
// data in public/ocr/lang is committed instead, as it does not come from npm.
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "public", "ocr", "engine");
mkdirSync(out, { recursive: true });

const files = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  // LSTM-only cores: the app only runs the LSTM engine. Tesseract picks one of
  // these at run time by what the phone's browser supports.
  [
    "tesseract.js-core/tesseract-core-lstm.wasm.js",
    "tesseract-core-lstm.wasm.js",
  ],
  [
    "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-simd-lstm.wasm.js",
  ],
  [
    "tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ],
];

for (const [from, to] of files) {
  copyFileSync(join(root, "node_modules", from), join(out, to));
}
console.log(`[ocr] copied ${files.length} files to public/ocr/engine`);
