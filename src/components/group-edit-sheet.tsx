"use client";

import { useId, useMemo, useState, useTransition } from "react";
import { ArrowLeft, Loader2, Search, X } from "lucide-react";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateGroup } from "@/lib/companies/actions";
import { companySearchFields, matchesSearch } from "@/lib/companies/match";
import { orderForGroupEditor, type GroupLite } from "@/lib/companies/grouping";
import { GROUP_NAME_MAX } from "@/lib/validation/group";
import { useVisualViewport } from "@/lib/use-visual-viewport";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";
import type { CompanyWithContacts } from "@/lib/companies/queries";

/**
 * Edits one group: its name, and which companies are in it. A checklist of
 * every company, ticked when it belongs here; ticking one from another group
 * moves it, unticking leaves it ungrouped.
 *
 * Full screen from the top, like the route picker, so the search box is not
 * under the keyboard. Mount it with a `key` per group: its state starts from
 * the props and is not meant to follow them while open.
 */
export function GroupEditSheet({
  group,
  companies,
  groups,
  onClose,
  onSaved,
}: {
  group: GroupLite;
  companies: CompanyWithContacts[];
  groups: GroupLite[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const nameId = useId();
  const viewport = useVisualViewport();
  const [name, setName] = useState(group.name);
  const [selected, setSelected] = useState<Set<string>>(
    () =>
      new Set(
        companies.filter((c) => c.group_id === group.id).map((c) => c.id),
      ),
  );
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Fixed for the life of the sheet, so ticking never reorders the list.
  const [ordered] = useState(() => orderForGroupEditor(companies, group.id));
  const shown = useMemo(
    () => ordered.filter((c) => matchesSearch(companySearchFields(c), query)),
    [ordered, query],
  );
  const groupName = new Map(groups.map((g) => [g.id, g.name]));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateGroup(group.id, {
        name,
        memberIds: [...selected],
      });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      onSaved();
    });
  }

  return (
    <Sheet open onOpenChange={(open) => !open && !pending && onClose()}>
      <SheetContent
        side="top"
        showCloseButton={false}
        className="mx-auto flex max-w-md flex-col gap-0 border-b-0 p-0"
        style={{
          top: viewport?.offsetTop ?? 0,
          height: viewport?.height ?? "100dvh",
        }}
        // Mostly this screen is for ticking; popping the keyboard on open
        // would cover half the list for nothing.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <SheetHeader
          className="shrink-0 gap-3 border-b px-4 pb-3"
          style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
        >
          <div className="-ml-2 flex items-center gap-1">
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-11 shrink-0"
                aria-label={vi.common.close}
                disabled={pending}
              >
                <ArrowLeft className="size-5" aria-hidden />
              </Button>
            </SheetClose>
            <SheetTitle className="text-lg font-bold">
              {vi.groups.editTitle}
            </SheetTitle>
          </div>
          <SheetDescription className="sr-only">
            {vi.groups.editHint}
          </SheetDescription>

          <div className="space-y-1.5">
            <Label htmlFor={nameId} className="text-sm font-semibold">
              {vi.groups.name}
            </Label>
            <Input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={GROUP_NAME_MAX}
              autoComplete="off"
              enterKeyHint="done"
              className="h-12"
            />
          </div>

          <div className="relative">
            <Search
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={vi.companies.searchPlaceholder}
              aria-label={vi.companies.search}
              enterKeyHint="search"
              autoComplete="off"
              className="h-12 pr-11 pl-9"
            />
            {query && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute top-1/2 right-1 size-10 -translate-y-1/2"
                aria-label={vi.companies.clearSearch}
                onClick={() => setQuery("")}
              >
                <X className="size-4" aria-hidden />
              </Button>
            )}
          </div>

          <p className="text-muted-foreground text-xs leading-5">
            {vi.groups.editHint}
          </p>
        </SheetHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          {shown.length === 0 ? (
            <p className="text-muted-foreground py-10 text-center text-sm">
              {companies.length === 0 ? vi.picker.empty : vi.companies.notFound}
            </p>
          ) : (
            <ul className="space-y-2">
              {shown.map((c) => {
                const checked = selected.has(c.id);
                const elsewhere =
                  c.group_id && c.group_id !== group.id
                    ? groupName.get(c.group_id)
                    : undefined;
                return (
                  <li key={c.id}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors",
                        checked
                          ? "border-primary bg-tint"
                          : "bg-card hover:bg-muted",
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
                            checked
                              ? "text-tint-foreground"
                              : "text-foreground",
                          )}
                        >
                          {c.display_name}
                        </span>
                        <span className="text-muted-foreground mt-0.5 block text-sm leading-5 wrap-anywhere">
                          {c.address}
                        </span>
                        {elsewhere && (
                          <span className="text-muted-foreground mt-1 block text-xs font-medium">
                            {checked
                              ? vi.groups.movingFrom(elsewhere)
                              : vi.groups.inOtherGroup(elsewhere)}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {error && (
          <p className="bg-destructive/10 text-destructive mx-4 mb-2 rounded-lg p-2.5 text-sm">
            {error}
          </p>
        )}

        <SheetFooter
          className="shrink-0 flex-row gap-3 border-t px-4 py-3"
          style={{
            paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <Button
            variant="outline"
            className="h-action flex-1"
            onClick={onClose}
            disabled={pending}
          >
            {vi.groups.cancel}
          </Button>
          <Button
            className="h-action flex-[2] gap-2 font-semibold"
            onClick={save}
            disabled={pending || name.trim() === ""}
          >
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {vi.groups.saveMembers(selected.size)}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
