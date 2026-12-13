"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Crop,
  Image as ImageIcon,
  ImagePlus,
  List,
  Loader2,
  Maximize,
  RotateCw,
  ScanText,
  SquareDashed,
  ZoomIn,
  ZoomOut,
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
import {
  LineSnippet,
  PhotoBoxes,
  type ReadImage,
} from "@/components/scan-photo-view";
import { replaceRegionRows, type Box } from "@/lib/ocr/boxes";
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
  readRegion,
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
type Row = ScannedLine & { unclear: boolean; box: Box };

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
  const [readImage, setReadImage] = useState<ReadImage | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  // "Trên ảnh": the photo with a frame per line; tapping one copies it and
  // opens it for editing below.
  const [view, setView] = useState<"list" | "photo">("list");
  const [active, setActive] = useState<number | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [copiedActive, setCopiedActive] = useState(false);
  // Framing a region by hand to read it again (readRegion).
  const [drawing, setDrawing] = useState(false);
  const [regionState, setRegionState] = useState<
    "idle" | "reading" | "nothing"
  >("idle");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const cameraRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLInputElement>(null);
  const bulkId = useId();

  // The decoded photo holds tens of MB; free it as soon as it is replaced.
  useEffect(() => () => photo?.close(), [photo]);
  useEffect(
    () => () => {
      if (readImage) {
        URL.revokeObjectURL(readImage.url);
        readImage.bitmap.close();
      }
    },
    [readImage],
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
    setReadImage(null);
    setRows([]);
    setView("list");
    setActive(null);
    setZoomed(false);
    setDrawing(false);
    setRegionState("idle");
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
      const { lines, image } = await readPhoto(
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
          box: l.box,
        })),
      );
      setSelected(new Set());
      setActive(null);
      setReadImage(image ? await decodeReadImage(image) : null);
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

  async function pick(index: number) {
    setActive(index);
    setCopiedActive(false);
    await copyText(copyTextFor(rows[index].text));
    setCopiedActive(true);
  }

  async function readFramed(region: Box) {
    if (!readImage) return;
    setDrawing(false);
    setRegionState("reading");
    try {
      const lines = await readRegion(readImage.bitmap, region);
      if (lines.every((l) => l.unclear)) {
        setRegionState("nothing");
        return;
      }
      const guesses = guessFields(lines.map((l) => l.text));
      const fresh: Row[] = lines.map((l, i) => ({
        text: l.text,
        unclear: l.unclear,
        field: l.unclear ? "ignore" : guesses[i],
        box: l.box,
      }));
      const next = replaceRegionRows(rows, region, fresh);
      setRows(next.rows);
      // Indexes moved; a tick on a replaced row would land on another.
      setSelected(new Set());
      setRegionState("idle");
      const first = fresh.findIndex((r) => !r.unclear);
      const index = next.firstNew + Math.max(0, first);
      setActive(index);
      setCopiedActive(false);
      await copyText(copyTextFor(next.rows[index].text));
      setCopiedActive(true);
    } catch {
      setRegionState("nothing");
    }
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
      snippet={
        readImage && <LineSnippet image={readImage} box={rows[index].box} />
      }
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
              {readImage && (
                <div
                  role="group"
                  aria-label={vi.scan.viewLabel}
                  className="bg-muted grid grid-cols-2 gap-1 rounded-xl p-1"
                >
                  {(
                    [
                      ["list", List, vi.scan.viewList],
                      ["photo", ImageIcon, vi.scan.viewPhoto],
                    ] as const
                  ).map(([key, Icon, label]) => (
                    <Button
                      key={key}
                      type="button"
                      variant={view === key ? "default" : "ghost"}
                      aria-pressed={view === key}
                      className="h-10 gap-2"
                      onClick={() => setView(key)}
                    >
                      <Icon className="size-4" aria-hidden />
                      {label}
                    </Button>
                  ))}
                </div>
              )}
            </>
          )}

          {stage.kind === "review" && view === "photo" && readImage && (
            <>
              <p
                className={cn(
                  "text-xs leading-5",
                  regionState === "nothing"
                    ? "text-destructive"
                    : "text-muted-foreground",
                )}
                aria-live="polite"
              >
                {regionState === "reading" ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    {vi.scan.regionReading}
                  </span>
                ) : regionState === "nothing" ? (
                  vi.scan.regionNothing
                ) : drawing ? (
                  vi.scan.drawHint
                ) : (
                  vi.scan.photoHint
                )}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={drawing ? "default" : "outline"}
                  aria-pressed={drawing}
                  className="h-10 gap-1.5"
                  disabled={regionState === "reading"}
                  onClick={() => {
                    setDrawing((d) => !d);
                    setRegionState("idle");
                  }}
                >
                  <SquareDashed className="size-4" aria-hidden />
                  {drawing ? vi.scan.stopDrawing : vi.scan.drawRegion}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 gap-1.5"
                  onClick={() => setZoomed((z) => !z)}
                >
                  {zoomed ? (
                    <ZoomOut className="size-4" aria-hidden />
                  ) : (
                    <ZoomIn className="size-4" aria-hidden />
                  )}
                  {zoomed ? vi.scan.zoomOut : vi.scan.zoomIn}
                </Button>
              </div>
              <PhotoBoxes
                image={readImage}
                lines={rows}
                active={active}
                zoomed={zoomed}
                onPick={pick}
                drawing={drawing && regionState !== "reading"}
                onRegion={readFramed}
              />
            </>
          )}

          {stage.kind === "review" && (view === "list" || !readImage) && (
            <>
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
            {view === "photo" && active !== null && rows[active] && (
              <div className="space-y-1" aria-live="polite">
                <p className="text-muted-foreground text-xs font-medium">
                  {copiedActive ? vi.scan.copiedFromPhoto : vi.scan.lineText}
                </p>
                <ScanRow
                  as="div"
                  line={rows[active]}
                  checked={false}
                  onText={(t) => setText(active, t)}
                  onField={(f) => setField(active, f)}
                />
              </div>
            )}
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
  snippet,
  as: Tag = "li",
}: {
  line: ScannedLine;
  checked: boolean;
  /** Without it, no tick box: the row stands alone (under the photo). */
  onToggle?: () => void;
  onText: (text: string) => void;
  onField: (field: LineField) => void;
  /** The piece of the photo the line came from, shown above it. */
  snippet?: React.ReactNode;
  as?: "li" | "div";
}) {
  const [copied, setCopied] = useState(false);
  const fieldId = useId();

  async function copy() {
    await copyText(copyTextFor(line.text));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Tag
      className={cn(
        "space-y-2 rounded-xl border p-2.5",
        checked ? "border-primary bg-tint" : "bg-card",
        line.field === "ignore" && !checked && onToggle && "opacity-70",
      )}
    >
      {snippet && <div className={cn(onToggle && "pl-7")}>{snippet}</div>}
      <div className="flex items-center gap-2">
        {onToggle && (
          <Checkbox
            checked={checked}
            onCheckedChange={onToggle}
            aria-label={vi.scan.selectLine}
            className="size-5"
          />
        )}
        <Input
          value={line.text}
          onChange={(e) => onText(e.target.value)}
          aria-label={vi.scan.lineText}
          className="h-10 min-w-0 flex-1 text-sm"
          autoComplete="off"
        />
      </div>
      <div className={cn("flex items-center gap-2", onToggle && "pl-7")}>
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
    </Tag>
  );
}

/** Decodes the read image once, for the strips and the photo view. */
async function decodeReadImage(image: {
  blob: Blob;
  bitmap: ImageBitmap;
  width: number;
  height: number;
}): Promise<ReadImage | null> {
  const url = URL.createObjectURL(image.blob);
  const element = new Image();
  element.src = url;
  try {
    await element.decode();
  } catch {
    URL.revokeObjectURL(url);
    image.bitmap.close();
    return null;
  }
  return {
    url,
    element,
    bitmap: image.bitmap,
    width: image.width,
    height: image.height,
  };
}
