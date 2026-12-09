"use client";

import { Phone } from "lucide-react";
import { CopyPhoneButton, ZaloButton } from "@/components/phone-actions";

export type ContactRow = {
  id: string;
  contact_name: string | null;
  phone: string | null;
};

/**
 * One row per contact: the number itself calls (one tap), with Zalo and copy
 * beside it — the same two actions as the company form's popup. Used on the
 * trip page and in the contacts sheet behind a map pin.
 */
export function ContactRows({ contacts }: { contacts: ContactRow[] }) {
  return (
    <ul className="space-y-1.5">
      {contacts.map((c) => (
        <li key={c.id} className="flex items-center gap-1.5">
          {c.phone ? (
            <>
              <a
                href={`tel:${c.phone}`}
                className="text-primary dark:text-brand-light hover:bg-muted flex min-h-10 min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1 text-sm font-medium"
              >
                <Phone className="size-3.5 shrink-0" aria-hidden />
                <span className="tnum shrink-0">{c.phone}</span>
                {c.contact_name && (
                  <span className="text-muted-foreground truncate font-normal">
                    · {c.contact_name}
                  </span>
                )}
              </a>
              <ZaloButton phone={c.phone} compact />
              <CopyPhoneButton phone={c.phone} compact />
            </>
          ) : (
            <span className="text-muted-foreground inline-flex min-h-10 items-center gap-1.5 px-1 text-sm">
              <Phone className="size-3.5" aria-hidden />
              {c.contact_name}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
