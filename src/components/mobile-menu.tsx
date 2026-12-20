"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon, IconButton } from "@/components/ui";
import { ActiveLink } from "@/components/active-link";
import { logoutAction } from "@/app/actions/auth";

/**
 * Phone menu: a compact bar with search and menu buttons; the menu opens a
 * full-height sheet with large tap targets (plan Phase 3).
 */
export function MobileMenu({
  user,
  savedCount,
}: {
  user: { name: string } | null;
  savedCount: number;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const link =
    "flex min-h-12 items-center rounded-[var(--radius-sm)] px-3 text-base text-ink transition-colors duration-[var(--duration-fast)] hover:bg-brand-soft";

  return (
    <div className="flex items-center gap-1 sm:hidden">
      <Link
        href="/search?type=buy"
        aria-label="Search homes"
        className="inline-flex size-11 items-center justify-center rounded-[var(--radius-sm)] text-ink hover:bg-line-soft"
      >
        <Icon name="search" size={20} />
      </Link>
      <IconButton
        aria-label={open ? "Close menu" : "Open menu"}
        variant="ghost"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="mobile-menu"
      >
        <Icon name={open ? "close" : "menu"} size={20} />
      </IconButton>

      {open ? (
        <div id="mobile-menu" className="fixed inset-x-0 bottom-0 top-[64px] z-40 overflow-y-auto border-t border-line bg-page px-4 py-5">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            <Link href="/search?type=buy" className={link} onClick={() => setOpen(false)}>
              Buy
            </Link>
            <Link href="/search?type=rent" className={link} onClick={() => setOpen(false)}>
              Rent
            </Link>
            <ActiveLink href="/post" className={link} onClick={() => setOpen(false)}>
              Post a property
            </ActiveLink>
            {user ? (
              <>
                <ActiveLink href="/account/favorites" className={link} onClick={() => setOpen(false)}>
                  Saved homes
                  {savedCount > 0 ? <span className="num ml-2 rounded-full bg-well px-2 text-[13px] text-ink-soft">{savedCount}</span> : null}
                </ActiveLink>
                <ActiveLink href="/dashboard" className={link} onClick={() => setOpen(false)}>
                  My listings
                </ActiveLink>
                <ActiveLink href="/dashboard/leads" className={link} onClick={() => setOpen(false)}>
                  Enquiries
                </ActiveLink>
                <ActiveLink href="/account/profile" className={link} onClick={() => setOpen(false)}>
                  Profile
                </ActiveLink>
                <form action={logoutAction} className="mt-2 border-t border-line pt-3">
                  <button type="submit" className={`${link} w-full text-left text-ink-soft`}>
                    Log out ({user.name})
                  </button>
                </form>
              </>
            ) : (
              <ActiveLink href="/login" className={`${link} mt-2 border-t border-line pt-3`} onClick={() => setOpen(false)}>
                Log in
              </ActiveLink>
            )}
          </nav>
        </div>
      ) : null}
    </div>
  );
}
