"use client";

import { Phone, UserRound } from "lucide-react";
import { CopyPhoneButton, ZaloButton } from "@/components/phone-actions";

export type ContactRow = {
  id: string;
  contact_name: string | null;
  phone: string | null;
};

/**
 * One block per contact: the name on a line of its own, whole — it used to
 * trail the number on the same line and was cut to "· Anh Hù…" on a phone,
 * right where the rider needs to know who to ask for (owner, 29/12/2026).
 * Under it, the number itself calls (one tap), with Zalo and copy beside it —
 * the same two actions as the company form's popup. Used on the trip page,
 * in the company info dialog and in the contacts sheet behind a map pin.
 */
export function ContactRows({ contacts }: { contacts: ContactRow[] }) {
  return (
    <ul className="divide-y">
      {contacts.map((c) => (
        <li key={c.id} className="py-1.5 first:pt-0 last:pb-0">
          {c.contact_name && (
            <p className="flex items-start gap-1.5 px-1 pt-1 text-sm leading-5 font-medium wrap-anywhere">
              <UserRound
                className="text-muted-foreground mt-0.5 size-3.5 shrink-0"
                aria-hidden
              />
              {c.contact_name}
            </p>
          )}
          {c.phone && (
            <div className="flex items-center gap-1.5">
              <a
                href={`tel:${c.phone}`}
                aria-label={
                  c.contact_name ? `${c.phone} · ${c.contact_name}` : c.phone
                }
                className="text-primary dark:text-brand-light hover:bg-muted flex min-h-10 min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1 text-sm font-medium"
              >
                <Phone className="size-3.5 shrink-0" aria-hidden />
                <span className="tnum">{c.phone}</span>
              </a>
              <ZaloButton phone={c.phone} compact />
              <CopyPhoneButton phone={c.phone} compact />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
