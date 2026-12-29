"use client";

import { useId } from "react";
import { ChevronDown, Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";

/**
 * One accordion row for a company group: a header that toggles, and the
 * companies underneath. Shared by the companies page and the route picker.
 *
 * Controlled, because the lists force every group open while a search is
 * running — a match hidden inside a closed group would look like no match.
 */
export function GroupSection({
  name,
  count,
  far = false,
  open,
  onToggle,
  actions,
  children,
}: {
  name: string;
  count: number;
  /** Marked "tỉnh xa": a badge in the calendar's far colour. */
  far?: boolean;
  open: boolean;
  onToggle: () => void;
  /** Extra buttons at the end of the header, outside the toggle. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const bodyId = useId();

  return (
    // Tinted header, a thick brand edge on the left and a solid folder badge,
    // so a group reads apart from the plain white company cards beside it.
    // tint-foreground on tint is in check:contrast for both themes.
    <li className="border-primary/30 border-l-primary bg-card overflow-hidden rounded-xl border border-l-4">
      <div className="bg-tint text-tint-foreground flex items-center gap-1 pr-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={bodyId}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"
        >
          <span
            className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg"
            aria-hidden
          >
            <Folder className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold wrap-anywhere">{name}</span>
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="tnum text-xs font-medium">
                {vi.groups.count(count)}
              </span>
              {far && (
                <span className="bg-far text-far-foreground rounded-full px-2 py-0.5 text-[11px] font-bold">
                  {vi.groups.farBadge}
                </span>
              )}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "size-5 shrink-0 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
        {actions}
      </div>

      {open && (
        <div id={bodyId} className="border-primary/20 border-t p-2">
          {count === 0 ? (
            <p className="text-muted-foreground px-2 py-3 text-sm">
              {vi.groups.empty}
            </p>
          ) : (
            <ul className="space-y-2">{children}</ul>
          )}
        </div>
      )}
    </li>
  );
}
