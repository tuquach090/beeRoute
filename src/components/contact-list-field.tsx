"use client";

import { useId, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Copy,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { contactSchema } from "@/lib/validation/company";
import { phoneForClipboard, zaloUrl } from "@/lib/companies/contact-links";
import { cn } from "@/lib/utils";
import { vi } from "@/lib/i18n/vi";

export type ContactValue = {
  id?: string;
  contactName?: string | null;
  phone?: string | null;
};

type Active =
  { index: number; mode: "view" | "edit" } | { index: null; mode: "edit" };

/**
 * The company form's contacts as a tidy list instead of a stack of inputs:
 * one row per contact, tap it for a popup to open Zalo, copy the number, edit
 * or delete. Inputs only appear when adding or editing (owner's request,
 * 08/12/2026), which keeps the form short on a phone.
 *
 * Controlled: the parent owns the values (react-hook-form's field array) and
 * any submit-time errors, passed in per row.
 */
export function ContactListField({
  contacts,
  errorAt,
  onAdd,
  onChange,
  onRemove,
}: {
  contacts: ContactValue[];
  errorAt: (index: number) => string | undefined;
  onAdd: (value: ContactValue) => void;
  onChange: (index: number, value: ContactValue) => void;
  onRemove: (index: number) => void;
}) {
  const [active, setActive] = useState<Active | null>(null);
  const current = active?.index != null ? contacts[active.index] : undefined;

  return (
    <>
      {contacts.length === 0 ? (
        <p className="text-muted-foreground rounded-xl border border-dashed p-4 text-center text-sm">
          {vi.companyForm.contactsEmpty}
        </p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl border bg-card">
          {contacts.map((c, index) => {
            const error = errorAt(index);
            const name = c.contactName?.trim();
            const phone = c.phone?.trim();
            return (
              <li key={c.id ?? index}>
                <button
                  type="button"
                  // A row with an error opens straight into editing: fixing
                  // it is the only reason to tap it.
                  onClick={() =>
                    setActive({ index, mode: error ? "edit" : "view" })
                  }
                  className={cn(
                    "hover:bg-muted flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors",
                    error && "bg-destructive/5",
                  )}
                >
                  <span className="bg-tint text-tint-foreground flex size-9 shrink-0 items-center justify-center rounded-full">
                    <User className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={cn(
                        "block truncate text-sm font-medium",
                        !name && "text-muted-foreground font-normal",
                      )}
                    >
                      {name || vi.companyForm.contactNoName}
                    </span>
                    <span
                      className={cn(
                        "tnum block text-sm",
                        phone ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {phone || vi.companyForm.contactNoPhone}
                    </span>
                    {error && (
                      <span className="text-destructive flex items-center gap-1 text-xs">
                        <AlertTriangle className="size-3" aria-hidden />
                        {error}
                      </span>
                    )}
                  </span>
                  <ChevronRight
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Button
        type="button"
        variant="secondary"
        className="h-12 w-full gap-2 font-semibold"
        onClick={() => setActive({ index: null, mode: "edit" })}
      >
        <Plus className="size-4" aria-hidden />
        {vi.companyForm.addContact}
      </Button>

      <Dialog
        open={active !== null}
        onOpenChange={(open) => !open && setActive(null)}
      >
        {/* Anchored near the top rather than centred: the edit inputs need
            the keyboard, which takes the lower half of the screen. */}
        <DialogContent className="top-[max(1rem,env(safe-area-inset-top))] max-h-[85dvh] translate-y-0 overflow-y-auto rounded-2xl">
          {active?.mode === "view" && current ? (
            <ContactActions
              contact={current}
              onEdit={() => setActive({ index: active.index, mode: "edit" })}
              onDelete={() => {
                onRemove(active.index);
                setActive(null);
              }}
              onClose={() => setActive(null)}
            />
          ) : active ? (
            <ContactEditor
              // Keyed so the inputs start from the right contact each time.
              key={active.index ?? "new"}
              initial={current ?? {}}
              isNew={active.index === null}
              onSave={(value) => {
                if (active.index === null) onAdd(value);
                else onChange(active.index, { ...current, ...value });
                setActive(null);
              }}
              onDelete={
                active.index === null
                  ? undefined
                  : () => {
                      onRemove(active.index!);
                      setActive(null);
                    }
              }
              onCancel={() => setActive(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** The popup for a saved contact: Zalo, copy, edit, delete. */
function ContactActions({
  contact,
  onEdit,
  onDelete,
  onClose,
}: {
  contact: ContactValue;
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const phone = contact.phone?.trim() ?? "";
  const zalo = phone ? zaloUrl(phone) : null;

  async function copy() {
    const text = phoneForClipboard(phone);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Older in-app browsers refuse the Clipboard API; the hidden-textarea
      // route still works in them.
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-left">
          {contact.contactName?.trim() || vi.companyForm.contactNoName}
        </DialogTitle>
        <DialogDescription className="tnum text-left text-base">
          {phone || vi.companyForm.contactNoPhone}
        </DialogDescription>
      </DialogHeader>

      {phone && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            asChild={Boolean(zalo)}
            className="h-12 gap-2 font-semibold"
            disabled={!zalo}
          >
            {zalo ? (
              <a href={zalo} target="_blank" rel="noopener noreferrer">
                <MessageCircle className="size-4" aria-hidden />
                {vi.companyForm.openZalo}
              </a>
            ) : (
              <span>
                <MessageCircle className="size-4" aria-hidden />
                {vi.companyForm.openZalo}
              </span>
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 gap-2 font-semibold"
            onClick={copy}
          >
            {copied ? (
              <Check className="size-4" aria-hidden />
            ) : (
              <Copy className="size-4" aria-hidden />
            )}
            <span aria-live="polite">
              {copied ? vi.companyForm.copied : vi.companyForm.copyPhone}
            </span>
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="secondary"
          className="h-12 gap-2"
          onClick={onEdit}
        >
          <Pencil className="size-4" aria-hidden />
          {vi.companyForm.editContact}
        </Button>
        <Button
          type="button"
          variant="ghost"
          className="text-destructive h-12 gap-2"
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden />
          {vi.companyForm.removeContact}
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        className="h-11 w-full"
        onClick={onClose}
      >
        {vi.common.close}
      </Button>
    </>
  );
}

/**
 * Name and number inputs, checked with the same contactSchema the save uses,
 * so a bad number is caught here rather than at the bottom of the form.
 * Nothing reaches the form until "Lưu"; "Huỷ" leaves the contact as it was.
 */
function ContactEditor({
  initial,
  isNew,
  onSave,
  onDelete,
  onCancel,
}: {
  initial: ContactValue;
  isNew: boolean;
  onSave: (value: ContactValue) => void;
  onDelete?: () => void;
  onCancel: () => void;
}) {
  const nameId = useId();
  const phoneId = useId();
  const [name, setName] = useState(initial.contactName ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [errors, setErrors] = useState<{
    name?: string;
    phone?: string;
    form?: string;
  }>({});

  function save() {
    if (!name.trim() && !phone.trim()) {
      setErrors({ form: vi.companyForm.contactEmptyError });
      return;
    }
    const parsed = contactSchema.safeParse({ contactName: name, phone });
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "contactName") next.name = issue.message;
        if (issue.path[0] === "phone") next.phone = issue.message;
      }
      setErrors(next);
      return;
    }
    onSave({ contactName: name.trim(), phone: phone.trim() });
  }

  return (
    <div
      // Enter in either box saves, without submitting the company form the
      // dialog is portalled out of but still nested in React's tree.
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          save();
        }
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle className="text-left">
          {isNew
            ? vi.companyForm.addContactTitle
            : vi.companyForm.editContactTitle}
        </DialogTitle>
        <DialogDescription className="text-left">
          {vi.companyForm.contactsHint}
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-1.5">
        <Label htmlFor={nameId} className="text-muted-foreground text-xs">
          {vi.companyForm.contactName}
        </Label>
        <Input
          id={nameId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={vi.companyForm.contactNamePlaceholder}
          maxLength={120}
          autoComplete="off"
          className="h-12"
          aria-invalid={Boolean(errors.name)}
          autoFocus
        />
        {errors.name && (
          <p className="text-destructive text-xs">{errors.name}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={phoneId} className="text-muted-foreground text-xs">
          {vi.companyForm.phone}
        </Label>
        <Input
          id={phoneId}
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder={vi.companyForm.phonePlaceholder}
          autoComplete="off"
          enterKeyHint="done"
          className="tnum h-12"
          aria-invalid={Boolean(errors.phone)}
        />
        {errors.phone && (
          <p className="text-destructive text-xs">{errors.phone}</p>
        )}
      </div>

      {errors.form && <p className="text-destructive text-sm">{errors.form}</p>}

      <DialogFooter className="flex-row gap-3">
        <Button
          type="button"
          variant="outline"
          className="h-12 flex-1"
          onClick={onCancel}
        >
          {vi.companyForm.cancel}
        </Button>
        <Button
          type="button"
          className="h-12 flex-1 font-semibold"
          onClick={save}
        >
          {vi.companyForm.saveContact}
        </Button>
      </DialogFooter>

      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          className="text-destructive h-11 w-full gap-2"
          onClick={onDelete}
        >
          <Trash2 className="size-4" aria-hidden />
          {vi.companyForm.removeContact}
        </Button>
      )}
    </div>
  );
}
