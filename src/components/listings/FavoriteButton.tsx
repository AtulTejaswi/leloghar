"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon, useToast } from "@/components/ui";

/** Save a home (USER-01). The API reads the user from the session cookie. */
export function FavoriteButton({
  listingId,
  isFavorited = false,
}: {
  listingId: string;
  isFavorited?: boolean;
}) {
  const [saved, setSaved] = useState(isFavorited);
  const [busy, setBusy] = useState(false);
  const { show } = useToast();
  const router = useRouter();
  const pathname = usePathname();

  async function toggle() {
    if (busy) return;
    // Optimistic: the heart flips at once and goes back if the request fails.
    const next = !saved;
    setSaved(next);
    setBusy(true);
    try {
      const response = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        favorited?: boolean;
        error?: string;
        loginRequired?: boolean;
      };
      if (result.loginRequired) {
        setSaved(!next);
        show("Log in to save homes.", "info");
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!response.ok || !result.success) {
        setSaved(!next);
        show(result.error ?? "Could not save this home.", "error");
        return;
      }
      setSaved(Boolean(result.favorited));
      show(result.favorited ? "Saved to your home." : "Removed from saved homes.", "success");
      // Let server-rendered lists (saved homes, search) show the new state.
      router.refresh();
    } catch {
      setSaved(!next);
      show("Could not save this home. Check your connection.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? "Remove from saved homes" : "Save this home"}
      className={`relative z-20 inline-flex size-9 items-center justify-center rounded-full border border-line bg-surface/95 text-ink transition-colors duration-[var(--duration-fast)] hover:border-brand hover:text-brand disabled:opacity-60 ${
        saved ? "text-clay" : ""
      }`}
    >
      <Icon name="heart" size={16} filled={saved} />
    </button>
  );
}
