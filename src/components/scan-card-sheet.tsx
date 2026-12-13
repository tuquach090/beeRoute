"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Crop,
  ImagePlus,
  Loader2,
  Maximize,
  RotateCw,
  ScanText,
} from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { PhotoCropper } from "@/components/photo-cropper";
import { copyText } from "@/lib/clipboard";
import {
  LINE_FIELDS,
  buildScanResult,
  copyTextFor,
  guessFields,
  type LineField,
  type ScanResult,
  type ScannedLine,
} from "@/lib/ocr/card-text";
import { FULL_CROP, rotateCropClockwise, type CropBox } from "@/lib/ocr/crop";
import { rotateClockwise, type Rotation } from "@/lib/ocr/preprocess";
import {
  loadPhoto,
  readPhoto,
  releaseOcr,
  type OcrProgress,
} from "@/lib/ocr/recognize";
import { useVisualViewport } from "@/lib/use-visual-viewport";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";

type Stage =
  | { kind: "pick" }
  | { kind: "loading" }
  | { kind: "crop" }
  | { kind: "reading"; progress: OcrProgress | null }
  | { kind: "review" }
  | { kind: "error"; message: string };

/** A line read off the photo, as the rider is editing it. */
type Row = ScannedLine & { unclear: boolean };

/** Header, hint, buttons and footer around the photo while framing. */
const CROP_CHROME_PX = 250;

/**
 * "Chụp ảnh để lấy thông tin" on the new-company page (owner, 13/12/2026).
 *
 * Photo → the rider frames the slip and turns it upright → text read on the
 * phone (src/lib/ocr/recognize.ts, no AI, nothing uploaded) → one row per
 * line. Each row can be corrected, copied, and given a field; several rows
 * can be ticked and given a field at once. Each row arrives with a guessed
 * field as a starting point, and lines the reader was unsure of are folded
 * away. "Điền vào form" hands the result to the company form, which fills its
 * fields and appends contacts.
 *
 * The framing step is there because the real photos are delivery notes in a
 * plastic bag on a carpet or a motorbike seat (owner's samples, 13/12/2026):
 * read whole, the background drowned the slip.
 *
 * Full screen from the top like the route picker, so row inputs stay above
 * the keyboard. The photo is never saved anywhere.
 */
export function ScanCardSheet({
  onApply,
}: {
  onApply: (result: ScanResult) => void;
}) {
  const viewport = useVisualViewport();
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [crop, setCrop] = useState<CropBox>(FULL_CROP);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const bulkId = useId();

  // The decoded photo holds tens of MB; free it as soon as it is replaced.
  useEffect(() => () => photo?.close(), [photo]);
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const result = useMemo(() => buildScanResult(rows), [rows]);
  const hasAnything =
    result.displayName !== null ||
    result.address !== null ||
    result.note !== null ||
    result.contacts.length > 0;

  const clear = rows.flatMap((r, i) => (r.unclear ? [] : [i]));
  const unclear = rows.flatMap((r, i) => (r.unclear ? [i] : []));

  function reset() {
    setStage({ kind: "pick" });
    setPhoto(null);
    setRotation(0);
    setCrop(FULL_CROP);
    setPreviewUrl(null);
    setRows([]);
    setSelected(new Set());
  }

  function openChange(next: boolean) {
    setOpen(next);
    if (!next) {
      reset();
      // The engine holds tens of MB; let it go until the next scan.
      void releaseOcr();
    }
  }

  async function handleFile(file: File | undefined) {
    if (cameraRef.current) cameraRef.current.value = "";
    if (libraryRef.current) libraryRef.current.value = "";
    if (!file) return;

    setStage({ kind: "loading" });
    try {
      // Full size on purpose: the 1600px shrink used for delivery photos
      // blurs the small print on a slip past reading.
      setPhoto(await loadPhoto(file));
      setRotation(0);
      setCrop(FULL_CROP);
      setStage({ kind: "crop" });
    } catch (e) {
      setStage({
        kind: "error",
        message: e instanceof Error ? e.message : vi.scan.failed,
      });
    }
  }

  function turn() {
    setRotation(rotateClockwise);
    setCrop(rotateCropClockwise);
  }

  async function read() {
    if (!photo) return;
    setStage({ kind: "reading", progress: null });
    try {
      const { lines, preview } = await readPhoto(
        photo,
        rotation,
        crop,
        (progress) => setStage({ kind: "reading", progress }),
      );
      // One stray clear word is what a sideways or blurry photo gives.
      if (lines.filter((l) => !l.unclear).length < 2) {
        setStage({ kind: "error", message: vi.scan.nothingFound });
        return;
      }
      const guesses = guessFields(lines.map((l) => l.text));
      setRows(
        lines.map((l, i) => ({
          text: l.text,
          unclear: l.unclear,
          // Unclear lines start unassigned: most are glare and background.
          field: l.unclear ? "ignore" : guesses[i],
        })),
      );
      setSelected(new Set());
      setPreviewUrl(preview ? URL.createObjectURL(preview) : null);
      setStage({ kind: "review" });
    } catch (e) {
      setStage({
        kind: "error",
        message: e instanceof Error ? e.message : vi.scan.failed,
      });
    }
  }

  function setField(index: number, field: LineField) {
    setRows((prev) => prev.map((l, i) => (i === index ? { ...l, field } : l)));
  }

  function setText(index: number, text: string) {
    setRows((prev) => prev.map((l, i) => (i === index ? { ...l, text } : l)));
  }

  function toggle(index: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }

  function assignSelected(field: LineField) {
    setRows((prev) =>
      prev.map((l, i) => (selected.has(i) ? { ...l, field } : l)),
    );
    setSelected(new Set());
  }

  function apply() {
    onApply(result);
    openChange(false);
  }

  const progressText =
    stage.kind === "loading"
      ? vi.scan.opening
      : stage.kind === "reading"
        ? stage.progress?.stage === "reading"
          ? vi.scan.reading(Math.round(stage.progress.progress * 100))
          : stage.progress?.stage === "loading"
            ? vi.scan.loadingEngine
            : vi.scan.preparing
        : null;

  const renderRow = (index: number) => (
    <ScanRow
      key={index}
      line={rows[index]}
      checked={selected.has(index)}
      onToggle={() => toggle(index)}
      onText={(t) => setText(index, t)}
      onField={(f) => setField(index, f)}
    />
  );

  return (
    <Sheet open={open} onOpenChange={openChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="secondary"
          className="h-12 w-full gap-2 font-semibold"
        >
          <ScanText className="size-5" aria-hidden />
          {vi.scan.open}
        </Button>
      </SheetTrigger>

      <SheetContent
        side="top"
        showCloseButton={false}
        className="mx-auto flex max-w-md flex-col gap-0 border-b-0 p-0"
        style={{
          top: viewport?.offsetTop ?? 0,
          height: viewport?.height ?? "100dvh",
        }}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetHeader
          className="shrink-0 flex-row items-center gap-1 border-b py-3 pr-4 pl-2"
          style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
        >
          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-11 shrink-0"
              aria-label={vi.common.close}
            >
              <ArrowLeft className="size-5" aria-hidden />
            </Button>
          </SheetClose>
          <SheetTitle className="text-lg font-bold">{vi.scan.title}</SheetTitle>
          <SheetDescription className="sr-only">
            {vi.scan.hint}
          </SheetDescription>
        </SheetHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-3">
          {stage.kind === "pick" && (
            <>
              <p className="text-muted-foreground text-sm leading-6">
                {vi.scan.hint}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  className="h-12 gap-2 font-semibold"
                  onClick={() => cameraRef.current?.click()}
                >
                  <Camera className="size-4" aria-hidden />
                  {vi.photos.take}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 gap-2"
                  onClick={() => libraryRef.current?.click()}
                >
                  <ImagePlus className="size-4" aria-hidden />
                  {vi.photos.pick}
                </Button>
              </div>
              <p className="text-muted-foreground text-xs leading-5">
                {vi.scan.privacy}
              </p>
            </>
          )}

          {stage.kind === "crop" && photo && (
            <>
              <p className="text-muted-foreground text-sm leading-6">
                {vi.scan.cropHint}
              </p>
              <div className="-mx-4">
                <PhotoCropper
                  photo={photo}
                  rotation={rotation}
                  crop={crop}
                  onCrop={setCrop}
                  maxHeight={
                    (viewport?.height ?? window.innerHeight) - CROP_CHROME_PX
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 gap-2"
                  onClick={turn}
                >
                  <RotateCw className="size-4" aria-hidden />
                  {vi.scan.rotate}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 gap-2"
                  onClick={() => setCrop(FULL_CROP)}
                >
                  <Maximize className="size-4" aria-hidden />
                  {vi.scan.wholePhoto}
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="h-11 w-full"
                onClick={reset}
              >
                {vi.scan.retake}
              </Button>
            </>
          )}

          {(stage.kind === "reading" || stage.kind === "loading") && (
            <p
              className="text-muted-foreground flex items-center gap-2 text-sm"
              aria-live="polite"
            >
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {progressText}
            </p>
          )}

          {stage.kind === "error" && (
            <div className="space-y-3">
              <p className="bg-destructive/10 text-destructive rounded-lg p-3 text-sm">
                {stage.message}
              </p>
              {photo && (
                <Button
                  type="button"
                  className="h-12 w-full gap-2"
                  onClick={() => setStage({ kind: "crop" })}
                >
                  <Crop className="size-4" aria-hidden />
                  {vi.scan.recrop}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="h-12 w-full"
                onClick={reset}
              >
                {vi.scan.tryAgain}
              </Button>
            </div>
          )}

          {stage.kind === "review" && (
            <>
              {previewUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt={vi.scan.photoAlt}
                  className="bg-muted max-h-40 w-full rounded-xl border object-contain"
                />
              )}
              <p className="text-muted-foreground text-xs leading-5">
                {vi.scan.reviewHint}
              </p>

              {selected.size > 0 && (
                <div className="bg-tint text-tint-foreground sticky top-0 z-10 flex items-center gap-2 rounded-xl p-2">
                  <label
                    htmlFor={bulkId}
                    className="shrink-0 pl-1 text-sm font-semibold"
                  >
                    {vi.scan.assignSelected(selected.size)}
                  </label>
                  <select
                    id={bulkId}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        assignSelected(e.target.value as LineField);
                      }
                    }}
                    className="border-input bg-card text-foreground h-10 min-w-0 flex-1 rounded-lg border px-2 text-sm"
                  >
                    <option value="" disabled>
                      {vi.scan.chooseField}
                    </option>
                    {LINE_FIELDS.map((f) => (
                      <option key={f} value={f}>
                        {vi.scan.fields[f]}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <ul className="space-y-2">{clear.map(renderRow)}</ul>

              {unclear.length > 0 && (
                <details className="group rounded-xl border border-dashed">
                  <summary className="text-muted-foreground flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
                    {vi.scan.unclearLines(unclear.length)}
                  </summary>
                  <ul className="space-y-2 px-2 pb-2">
                    {unclear.map(renderRow)}
                  </ul>
                </details>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 gap-2"
                  onClick={() => setStage({ kind: "crop" })}
                >
                  <Crop className="size-4" aria-hidden />
                  {vi.scan.recrop}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11"
                  onClick={reset}
                >
                  {vi.scan.retake}
                </Button>
              </div>
            </>
          )}

          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
          <input
            ref={libraryRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => handleFile(e.target.files?.[0])}
          />
        </div>

        {stage.kind === "crop" && (
          <SheetFooter
            className="shrink-0 gap-2 border-t px-4 py-3"
            style={{
              paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
            }}
          >
            <Button
              type="button"
              className="h-action w-full gap-2 font-semibold"
              onClick={read}
            >
              <ScanText className="size-5" aria-hidden />
              {vi.scan.read}
            </Button>
          </SheetFooter>
        )}

        {stage.kind === "review" && (
          <SheetFooter
            className="shrink-0 gap-2 border-t px-4 py-3"
            style={{
              paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
            }}
          >
            <p className="text-muted-foreground text-xs leading-5">
              {hasAnything ? vi.scan.summary(result) : vi.scan.nothingAssigned}
            </p>
            <Button
              type="button"
              className="h-action w-full font-semibold"
              onClick={apply}
              disabled={!hasAnything}
            >
              {vi.scan.apply}
            </Button>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** One line read off the photo: tick, correct, assign, copy. */
function ScanRow({
  line,
  checked,
  onToggle,
  onText,
  onField,
}: {
  line: ScannedLine;
  checked: boolean;
  onToggle: () => void;
  onText: (text: string) => void;
  onField: (field: LineField) => void;
}) {
  const [copied, setCopied] = useState(false);
  const fieldId = useId();

  async function copy() {
    await copyText(copyTextFor(line.text));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <li
      className={cn(
        "space-y-2 rounded-xl border p-2.5",
        checked ? "border-primary bg-tint" : "bg-card",
        line.field === "ignore" && !checked && "opacity-70",
      )}
    >
      <div className="flex items-center gap-2">
        <Checkbox
          checked={checked}
          onCheckedChange={onToggle}
          aria-label={vi.scan.selectLine}
          className="size-5"
        />
        <Input
          value={line.text}
          onChange={(e) => onText(e.target.value)}
          aria-label={vi.scan.lineText}
          className="h-10 min-w-0 flex-1 text-sm"
          autoComplete="off"
        />
      </div>
      <div className="flex items-center gap-2 pl-7">
        <label htmlFor={fieldId} className="sr-only">
          {vi.scan.fieldFor}
        </label>
        <select
          id={fieldId}
          value={line.field}
          onChange={(e) => onField(e.target.value as LineField)}
          className={cn(
            "border-input h-10 min-w-0 flex-1 rounded-lg border bg-transparent px-2 text-sm",
            line.field !== "ignore" && "border-primary font-semibold",
          )}
        >
          {LINE_FIELDS.map((f) => (
            <option key={f} value={f}>
              {vi.scan.fields[f]}
            </option>
          ))}
        </select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="size-10 shrink-0"
          onClick={copy}
          aria-label={copied ? vi.companyForm.copied : vi.scan.copyLine}
        >
          {copied ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
        </Button>
      </div>
    </li>
  );
}
