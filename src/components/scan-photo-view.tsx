"use client";

import { useEffect, useRef, useState } from "react";
import { boxFromDrag, boxPercent, paddedBox, type Box } from "@/lib/ocr/boxes";
import type { LineField } from "@/lib/ocr/card-text";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";

/** The framed, straightened photo that was read, decoded once. */
export type ReadImage = {
  url: string;
  element: HTMLImageElement;
  /** For reading a framed region again (readRegion). */
  bitmap: ImageBitmap;
  width: number;
  height: number;
};

/** Height of the strip of photo shown above each row, in CSS pixels. */
const SNIPPET_HEIGHT = 40;

/**
 * The piece of the photo a line was read from, above its row, so a misread
 * can be checked against the print without leaving the list.
 *
 * Drawn into a small canvas of its own rather than as a CSS background of
 * the whole photo: fifty rows each scaling a 2400px image would hold fifty
 * full-size copies in memory on iOS.
 */
export function LineSnippet({ image, box }: { image: ReadImage; box: Box }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const area = paddedBox(box, image.width, image.height);
  const scale = SNIPPET_HEIGHT / Math.max(1, area.y1 - area.y0);
  const width = Math.max(1, Math.round((area.x1 - area.x0) * scale));

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(SNIPPET_HEIGHT * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      image.element,
      area.x0,
      area.y0,
      area.x1 - area.x0,
      area.y1 - area.y0,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  }, [image, area.x0, area.y0, area.x1, area.y1, width]);

  return (
    // Long lines scroll sideways rather than shrink to unreadable.
    <div className="overflow-x-auto overscroll-x-contain rounded-md border bg-white">
      <canvas
        ref={ref}
        role="img"
        aria-label={vi.scan.snippetAlt}
        style={{ width, height: SNIPPET_HEIGHT }}
        className="block"
      />
    </div>
  );
}

/** Smaller than this, a drag was a slip of the finger, not a frame. */
const MIN_REGION_PX = 12;

/**
 * The photo with a frame around every line that was read. Tapping a frame
 * hands it to `onPick` (which copies it and opens it for editing). Frames are
 * placed in percentages, so zooming is just making the picture wider.
 *
 * While `drawing`, the frames step aside and a drag draws a region instead,
 * handed to `onRegion` in the photo's pixels to be read again.
 */
export function PhotoBoxes({
  image,
  lines,
  active,
  zoomed,
  onPick,
  drawing,
  onRegion,
}: {
  image: ReadImage;
  lines: { text: string; field: LineField; unclear: boolean; box: Box }[];
  active: number | null;
  zoomed: boolean;
  onPick: (index: number) => void;
  drawing: boolean;
  onRegion: (region: Box) => void;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{
    pointerId: number;
    from: { x: number; y: number };
    to: { x: number; y: number };
  } | null>(null);

  /** A pointer position in the photo's own pixels. */
  function toPhoto(e: React.PointerEvent) {
    const rect = surface.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * image.width,
      y: ((e.clientY - rect.top) / rect.height) * image.height,
    };
  }

  const region =
    drag && boxFromDrag(drag.from, drag.to, image.width, image.height);

  return (
    <div className="overflow-auto overscroll-contain rounded-xl border bg-white">
      <div
        ref={surface}
        className={cn("relative", drawing && "cursor-crosshair touch-none")}
        style={{ width: zoomed ? "250%" : "100%" }}
        onPointerDown={(e) => {
          if (!drawing) return;
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = toPhoto(e);
          setDrag({ pointerId: e.pointerId, from: p, to: p });
        }}
        onPointerMove={(e) => {
          if (drag?.pointerId !== e.pointerId) return;
          setDrag({ ...drag, to: toPhoto(e) });
        }}
        onPointerUp={(e) => {
          if (drag?.pointerId !== e.pointerId || !region) return;
          setDrag(null);
          // Compare on screen: a tap on a zoomed-out photo is a few photo
          // pixels wide but many more on a 2400px photo.
          const rect = surface.current!.getBoundingClientRect();
          const onScreen = rect.width / image.width;
          if (
            (region.x1 - region.x0) * onScreen >= MIN_REGION_PX &&
            (region.y1 - region.y0) * onScreen >= MIN_REGION_PX
          )
            onRegion(region);
        }}
        onPointerCancel={() => setDrag(null)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt={vi.scan.photoAlt}
          className="block h-auto w-full select-none"
          draggable={false}
        />
        {lines.map((line, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onPick(index)}
            aria-label={line.text}
            aria-pressed={active === index}
            style={boxPercent(line.box, image.width, image.height)}
            tabIndex={drawing ? -1 : undefined}
            className={cn(
              drawing && "pointer-events-none opacity-40",
              // A taller invisible hit area than the frame: lines of print
              // are only a few pixels high on a phone.
              "absolute rounded-sm border-2 after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-['']",
              line.field !== "ignore"
                ? "border-brand bg-brand/15"
                : "border-ink/60 bg-honey/10",
              line.unclear && "border-dashed opacity-60",
              active === index &&
                "border-honey bg-honey/30 z-10 opacity-100 ring-2 ring-ink",
            )}
          />
        ))}
        {region && (
          <div
            aria-hidden
            className="border-honey bg-honey/20 ring-ink pointer-events-none absolute border-2 ring-1"
            style={boxPercent(region, image.width, image.height)}
          />
        )}
      </div>
    </div>
  );
}
