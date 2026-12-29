"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, Search } from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { GroupSection } from "@/components/group-section";
import { cn } from "@/lib/utils";
import { groupCompanies, type GroupLite } from "@/lib/companies/grouping";
import { vi } from "@/lib/i18n/vi";
import { useVisualViewport } from "@/lib/use-visual-viewport";
import type { CompanyWithContacts } from "@/lib/companies/queries";

type Props = {
  companies: CompanyWithContacts[];
  groups: GroupLite[];
  selectedIds: string[];
  onConfirm: (ids: string[]) => void;
};

export function CompanyPickerSheet({
  companies,
  groups,
  selectedIds,
  onConfirm,
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Draft selection so closing with Huỷ leaves the route untouched.
  const [draft, setDraft] = useState<string[]>(selectedIds);
  const searchRef = useRef<HTMLInputElement>(null);
  const viewport = useVisualViewport();

  const [openGroups, setOpenGroups] = useState<Set<string>>(new Set());

  // Same grouping and matching as the company list: groups first, ungrouped
  // after, accents optional, every word counts.
  const grouped = useMemo(
    () => groupCompanies(companies, groups, query),
    [companies, groups, query],
  );
  // An empty group has nothing to pick, so the picker leaves it out.
  const visibleGroups = grouped.groups.filter((g) => g.companies.length > 0);
  const resultCount =
    visibleGroups.reduce((n, g) => n + g.companies.length, 0) +
    grouped.ungrouped.length;
  const searching = query.trim() !== "";

  function openChange(next: boolean) {
    if (next) {
      setDraft(selectedIds);
      setQuery("");
      // Open the groups that already hold a chosen stop, so the current
      // selection is visible without hunting for it.
      setOpenGroups(
        new Set(
          companies
            .filter((c) => c.group_id && selectedIds.includes(c.id))
            .map((c) => c.group_id as string),
        ),
      );
    }
    setOpen(next);
  }

  function toggleGroup(id: string) {
    setOpenGroups((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return nextSet;
    });
  }

  function row(c: CompanyWithContacts) {
    const checked = draft.includes(c.id);
    return (
      <li key={c.id}>
        <label
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
            checked ? "border-primary bg-tint" : "bg-card hover:bg-muted",
          )}
        >
          <Checkbox
            checked={checked}
            onCheckedChange={() => toggle(c.id)}
            className="mt-0.5"
          />
          <span className="min-w-0 flex-1">
            <span
              className={cn(
                "block font-medium",
                checked ? "text-tint-foreground" : "text-foreground",
              )}
            >
              {c.display_name}
            </span>
            <span className="mt-0.5 block text-sm leading-5 text-muted-foreground wrap-anywhere">
              {c.address}
            </span>
          </span>
        </label>
      </li>
    );
  }

  function toggle(id: string) {
    setDraft((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  return (
    <Sheet open={open} onOpenChange={openChange}>
      <SheetTrigger asChild>
        <Button variant="secondary" className="h-12 w-full gap-2 font-semibold">
          <Plus className="size-5" aria-hidden />
          {vi.route.addDestination}
        </Button>
      </SheetTrigger>

      {/* Full screen with the search box at the very top, not a bottom sheet.
          A sheet hanging off the bottom edge puts the search box in the half
          of the screen the keyboard takes, and the phone then shoves it
          around to keep it in view. Sizing to the visual viewport keeps the
          Xong button sitting on top of the keys instead of under them. */}
      <SheetContent
        side="top"
        showCloseButton={false}
        className="mx-auto flex max-w-md flex-col gap-0 border-b-0 p-0"
        style={{
          top: viewport?.offsetTop ?? 0,
          height: viewport?.height ?? "100dvh",
        }}
        onOpenAutoFocus={(e) => {
          // Radix focuses the first control, which is now the back button.
          e.preventDefault();
          searchRef.current?.focus();
        }}
      >
        <SheetHeader
          className="shrink-0 flex-row items-center gap-1 border-b py-3 pr-4 pl-2"
          style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
        >
          <SheetTitle className="sr-only">{vi.picker.title}</SheetTitle>
          <SheetDescription className="sr-only">
            {vi.picker.description}
          </SheetDescription>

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

          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={vi.picker.search}
              className="h-12 pl-9"
              aria-label={vi.picker.search}
              enterKeyHint="search"
              autoComplete="off"
            />
          </div>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          {resultCount === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-muted-foreground">
                {companies.length === 0 ? vi.picker.empty : vi.picker.notFound}
              </p>
              <Button asChild variant="outline" className="mt-4 gap-2">
                <Link href="/companies/new?returnTo=/">
                  <Plus className="size-4" aria-hidden />
                  {vi.picker.create}
                </Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-2">
              {visibleGroups.map(({ group, companies: members }) => {
                const picked = members.filter((c) =>
                  draft.includes(c.id),
                ).length;
                return (
                  <GroupSection
                    key={group.id}
                    name={group.name}
                    count={members.length}
                    far={group.is_far}
                    open={searching || openGroups.has(group.id)}
                    onToggle={() => toggleGroup(group.id)}
                    actions={
                      picked > 0 && (
                        // Solid, because the group header behind it is
                        // already the tint colour.
                        <span className="bg-primary text-primary-foreground tnum mr-2 shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">
                          {vi.picker.pickedInGroup(picked)}
                        </span>
                      )
                    }
                  >
                    {members.map(row)}
                  </GroupSection>
                );
              })}
              {grouped.ungrouped.map(row)}
            </ul>
          )}
        </div>

        <SheetFooter
          className="shrink-0 flex-row gap-3 border-t px-4 py-3"
          style={{
            paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <Button
            variant="outline"
            className="h-action flex-1"
            onClick={() => setOpen(false)}
          >
            {vi.picker.cancel}
          </Button>
          <Button
            className="h-action flex-[2] font-semibold"
            onClick={() => {
              onConfirm(draft);
              setOpen(false);
            }}
          >
            {vi.picker.done}
            {draft.length > 0 ? ` (${draft.length})` : ""}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
