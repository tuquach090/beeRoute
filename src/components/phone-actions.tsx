"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { phoneForClipboard, zaloUrl } from "@/lib/companies/contact-links";
import { vi } from "@/lib/i18n/vi";

/**
 * "Mở Zalo" and "Chép số" for one phone number, shared by the company form's
 * contact popup and the trip page's contact rows so both behave the same.
 *
 * `compact` is the icon-sized version for a row of contacts; otherwise the
 * full-width labelled button for a popup.
 */

async function copyText(text: string) {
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
}

export function ZaloButton({
  phone,
  compact = false,
}: {
  phone: string;
  compact?: boolean;
}) {
  // No link for a number that is not a valid Vietnamese one: a chat with the
  // wrong person is worse than no button.
  const zalo = zaloUrl(phone);
  if (!zalo) {
    return compact ? null : (
      <Button className="h-12 gap-2 font-semibold" disabled>
        <MessageCircle className="size-4" aria-hidden />
        {vi.companyForm.openZalo}
      </Button>
    );
  }

  return compact ? (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="h-10 shrink-0 gap-1 px-2.5 text-xs font-semibold"
    >
      <a
        href={zalo}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={vi.companyForm.openZaloFor(phone)}
      >
        <MessageCircle className="size-3.5" aria-hidden />
        Zalo
      </a>
    </Button>
  ) : (
    <Button asChild className="h-12 gap-2 font-semibold">
      <a href={zalo} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="size-4" aria-hidden />
        {vi.companyForm.openZalo}
      </a>
    </Button>
  );
}

export function CopyPhoneButton({
  phone,
  compact = false,
}: {
  phone: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await copyText(phoneForClipboard(phone));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  const icon = copied ? (
    <Check className={compact ? "size-3.5" : "size-4"} aria-hidden />
  ) : (
    <Copy className={compact ? "size-3.5" : "size-4"} aria-hidden />
  );

  return compact ? (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="size-10 shrink-0"
      onClick={copy}
      aria-label={
        copied ? vi.companyForm.copied : vi.companyForm.copyPhoneFor(phone)
      }
    >
      {icon}
    </Button>
  ) : (
    <Button
      type="button"
      variant="outline"
      className="h-12 gap-2 font-semibold"
      onClick={copy}
    >
      {icon}
      <span aria-live="polite">
        {copied ? vi.companyForm.copied : vi.companyForm.copyPhone}
      </span>
    </Button>
  );
}
