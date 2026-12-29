"use client";

import { useId, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GROUP_NAME_MAX } from "@/lib/validation/group";
import { vi } from "@/lib/i18n/vi";

type SubmitResult = { ok: true } | { ok: false; message: string };

/**
 * Asks for a new group's name, and whether it is a "tỉnh xa" group. The
 * caller does the saving in `onSubmit`; a refusal (say, a duplicate name)
 * stays in the dialog so the rider can fix it without retyping.
 */
export function GroupNameDialog({
  open,
  onOpenChange,
  title,
  initialName = "",
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  initialName?: string;
  onSubmit: (name: string, isFar: boolean) => Promise<SubmitResult>;
}) {
  const inputId = useId();
  const [name, setName] = useState(initialName);
  const [isFar, setIsFar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    if (pending) return;
    if (next) {
      setName(initialName);
      setIsFar(false);
      setError(null);
    }
    onOpenChange(next);
  }

  function submit(e: React.FormEvent) {
    // A form inside the company form would otherwise submit that one too.
    e.preventDefault();
    e.stopPropagation();
    setError(null);
    startTransition(async () => {
      const result = await onSubmit(name, isFar);
      if (result.ok) onOpenChange(false);
      else setError(result.message);
    });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="max-w-sm rounded-2xl">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="text-left">{title}</DialogTitle>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor={inputId} className="text-sm font-semibold">
              {vi.groups.name}
            </Label>
            <Input
              id={inputId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={vi.groups.namePlaceholder}
              maxLength={GROUP_NAME_MAX}
              autoComplete="off"
              enterKeyHint="done"
              className="h-12"
              aria-invalid={Boolean(error)}
              autoFocus
            />
            {error && <p className="text-destructive text-xs">{error}</p>}
          </div>

          <FarGroupSwitch checked={isFar} onCheckedChange={setIsFar} />

          <DialogFooter className="flex-row gap-3">
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1"
              onClick={() => change(false)}
              disabled={pending}
            >
              {vi.groups.cancel}
            </Button>
            <Button
              type="submit"
              className="h-12 flex-1 gap-2 font-semibold"
              disabled={pending || name.trim() === ""}
            >
              {pending && (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              )}
              {vi.groups.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The "tỉnh xa / đi xa" switch on a group (owner, 29/12/2026): trips that call
 * at a company in the group show as far trips on the calendar. Shared by the
 * new-group dialog and the group editor.
 */
export function FarGroupSwitch({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3">
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
      <span>
        <span className="block text-sm font-semibold">{vi.groups.far}</span>
        <span className="text-muted-foreground mt-0.5 block text-xs leading-5">
          {vi.groups.farHint}
        </span>
      </span>
    </label>
  );
}
