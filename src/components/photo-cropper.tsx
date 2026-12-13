"use client";

import { useEffect, useRef, useState } from "react";
import { dragCrop, type CropBox, type CropHandle } from "@/lib/ocr/crop";
import {
  rotatedSize,
  rotationMatrix,
  type Rotation,
} from "@/lib/ocr/preprocess";
import { vi } from "@/lib/i18n/vi";

const CORNERS: Exclude<CropHandle, "move">[] = ["nw", "ne", "sw", "se"];

/**
 * The photo, turned, with a frame to drag over the part worth reading. One
 * finger: a corner resizes, the inside moves. Everything outside the frame is
 * dimmed so it is obvious what will be read.
 */
export function PhotoCropper({
  photo,
  rotation,
  crop,
  onCrop,
  maxHeight,
}: {
  photo: ImageBitmap;
  rotation: Rotation;
  crop: CropBox;
  onCrop: (crop: CropBox) => void;
  maxHeight: number;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const drag = useRef<{
    handle: CropHandle;
    pointerId: number;
    startX: number;
    startY: number;
    startCrop: CropBox;
  } | null>(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    // Room left for the photo once the handles' margin is taken off.
    const measure = () => setBoxWidth(Math.max(0, el.clientWidth - 24));
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  const turned = rotatedSize(photo.width, photo.height, rotation);
  const fit = Math.min(
    boxWidth / turned.width,
    Math.max(160, maxHeight) / turned.height,
  );
  const shownWidth = Math.max(1, Math.floor(turned.width * fit));
  const shownHeight = Math.max(1, Math.floor(turned.height * fit));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || boxWidth === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(shownWidth * dpr);
    canvas.height = Math.round(shownHeight * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const s = canvas.width / turned.width;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.transform(...rotationMatrix(rotation, photo.width, photo.height));
    ctx.drawImage(photo, 0, 0);
  }, [photo, rotation, boxWidth, shownWidth, shownHeight, turned.width]);

  function start(handle: CropHandle, e: React.PointerEvent) {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = {
      handle,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: crop,
    };
  }

  function move(e: React.PointerEvent) {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    onCrop(
      dragCrop(
        d.startCrop,
        d.handle,
        (e.clientX - d.startX) / shownWidth,
        (e.clientY - d.startY) / shownHeight,
      ),
    );
  }

  function end(e: React.PointerEvent) {
    if (drag.current?.pointerId === e.pointerId) drag.current = null;
  }

  const frame = {
    left: crop.x * shownWidth,
    top: crop.y * shownHeight,
    width: crop.width * shownWidth,
    height: crop.height * shownHeight,
  };

  // Dimmed bands around the frame, in a clipped layer of their own so the
  // corner handles can stick out past the photo's edge and stay grabbable.
  const shade = "absolute bg-black/55";
  return (
    <div ref={boxRef} className="flex w-full justify-center px-3 py-3">
      <div
        className="relative touch-none select-none"
        style={{ width: shownWidth, height: shownHeight }}
      >
        <div className="absolute inset-0 overflow-hidden rounded-lg">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={vi.scan.photoAlt}
            style={{ width: shownWidth, height: shownHeight }}
            className="block"
          />
          <div
            className={shade}
            style={{ left: 0, top: 0, right: 0, height: frame.top }}
          />
          <div
            className={shade}
            style={{
              left: 0,
              right: 0,
              top: frame.top + frame.height,
              bottom: 0,
            }}
          />
          <div
            className={shade}
            style={{
              left: 0,
              top: frame.top,
              width: frame.left,
              height: frame.height,
            }}
          />
          <div
            className={shade}
            style={{
              left: frame.left + frame.width,
              right: 0,
              top: frame.top,
              height: frame.height,
            }}
          />
        </div>
        <div
          role="group"
          aria-label={vi.scan.frameLabel}
          className="absolute cursor-move border-2 border-white outline-ink outline-2"
          style={frame}
          onPointerDown={(e) => start("move", e)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          {CORNERS.map((corner) => (
            <span
              key={corner}
              aria-hidden
              onPointerDown={(e) => start(corner, e)}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              className="absolute flex size-11 items-center justify-center"
              style={{
                left: corner.endsWith("w") ? -22 : undefined,
                right: corner.endsWith("e") ? -22 : undefined,
                top: corner.startsWith("n") ? -22 : undefined,
                bottom: corner.startsWith("s") ? -22 : undefined,
              }}
            >
              <span className="bg-honey border-ink size-5 rounded-full border-2" />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
