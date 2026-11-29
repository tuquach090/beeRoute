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
  open,
  onToggle,
  actions,
  children,
}: {
  name: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  /** Extra buttons at the end of the header, outside the toggle. */
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const bodyId = useId();

  return (
    <li className="bg-card rounded-xl border">
      <div className="flex items-center gap-1 pr-1">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={bodyId}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-4 py-3 text-left"
        >
          <Folder className="text-primary size-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold wrap-anywhere">{name}</span>
            <span className="text-muted-foreground tnum block text-xs">
              {vi.groups.count(count)}
            </span>
          </span>
          <ChevronDown
            className={cn(
              "text-muted-foreground size-5 shrink-0 transition-transform",
              open && "rotate-180",
            )}
            aria-hidden
          />
        </button>
        {actions}
      </div>

      {open && (
        <div id={bodyId} className="border-t p-2">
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
