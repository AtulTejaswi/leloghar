"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button, Icon, Sheet } from "@/components/ui";
import { revealPhoneAction } from "@/app/actions/contact";

/** Phone bottom bar: Enquire opens the contact sheet, Call reveals the number after login. */
export function MobileContactBar({
  listingId,
  price,
  loginHref,
  loggedIn,
  children,
}: {
  listingId: string;
  price: string;
  loginHref: string;
  loggedIn: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call() {
    if (!loggedIn) {
      router.push(loginHref);
      return;
    }
    setBusy(true);
    try {
      const result = await revealPhoneAction(listingId);
      if (result.loginRequired) {
        router.push(loginHref);
        return;
      }
      if (result.phone) setPhone(result.phone);
      else setOpen(true);
    } catch {
      setOpen(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-2 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3">
          <p className="num min-w-0 flex-1 truncate font-display text-lg leading-tight text-ink">{price}</p>
          <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)} className="shrink-0">
            Enquire
          </Button>
          {phone ? (
            <a
              href={`tel:${phone}`}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[var(--radius-sm)] border border-brand bg-brand px-3 text-small font-medium text-white"
            >
              <Icon name="phone" size={16} />
              Call
            </a>
          ) : (
            <Button type="button" size="sm" loading={busy} onClick={call} className="shrink-0">
              <Icon name="phone" size={16} />
              Call
            </Button>
          )}
        </div>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Contact the owner">
        {children}
      </Sheet>
    </>
  );
}
