"use client";

import { useState } from "react";
import { Button, Icon } from "@/components/ui";
import { revealPhoneAction } from "@/app/actions/contact";

/** Signed-in only: reveals the poster's phone number and turns into a call link. */
export function PhoneReveal({ listingId }: { listingId: string }) {
  const [phone, setPhone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function reveal() {
    setBusy(true);
    setError(null);
    try {
      const result = await revealPhoneAction(listingId);
      if (result.phone) setPhone(result.phone);
      else setError(result.error ?? "Could not show the phone number.");
    } catch {
      setError("Could not show the phone number. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  if (phone) {
    const pretty = phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
    return (
      <a
        href={`tel:${phone}`}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--radius-sm)] border border-brand bg-brand-soft px-4 text-[15px] font-medium text-brand-dark transition-colors hover:border-brand-dark"
      >
        <Icon name="phone" size={16} />
        Call +91 {pretty}
      </a>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Button type="button" variant="secondary" onClick={reveal} loading={busy} className="w-full">
        <Icon name="phone" size={16} />
        Show phone number
      </Button>
      {error ? (
        <p role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
      <p className="text-[12px] text-ink-soft">Each reveal is logged. This protects the poster from spam.</p>
    </div>
  );
}
