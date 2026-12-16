"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icon, useToast } from "@/components/ui";
import { useFavoriteList } from "./favorites-context";

type ToggleResult = {
  success?: boolean;
  favorited?: boolean;
  error?: string;
  loginRequired?: boolean;
};

/**
 * Save a home (USER-01). The API reads the user from the session cookie.
 * Inside a list that provides FavoriteListProvider it hides the removed card
 * and offers Undo in the toast.
 */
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
  const list = useFavoriteList();

  async function sendToggle(): Promise<ToggleResult | null> {
    try {
      const response = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      return (await response.json()) as ToggleResult;
    } catch {
      return null;
    }
  }

  async function undo() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await sendToggle();
      if (!result) {
        show("Could not save this home. Check your connection.", "error");
        return;
      }
      if (!result.success || !result.favorited) {
        show(result.error ?? "Could not save this home.", "error");
        return;
      }
      setSaved(true);
      list?.onChange(listingId, true);
      router.refresh();
      show("Added back to saved homes.", "success");
    } finally {
      setBusy(false);
    }
  }

  async function toggle() {
    if (busy) return;
    // Optimistic: the heart flips at once and goes back if the request fails.
    const next = !saved;
    setSaved(next);
    setBusy(true);
    try {
      const result = await sendToggle();
      if (!result) {
        setSaved(!next);
        show("Could not save this home. Check your connection.", "error");
        return;
      }
      if (result.loginRequired) {
        setSaved(!next);
        show("Log in to save homes.", "info");
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (!result.success) {
        setSaved(!next);
        show(result.error ?? "Could not save this home.", "error");
        return;
      }
      const favorited = Boolean(result.favorited);
      setSaved(favorited);
      list?.onChange(listingId, favorited);
      if (favorited) {
        show("Saved to your home.", "success");
      } else if (list) {
        show("Removed from saved homes.", "info", { label: "Undo", onClick: () => void undo() });
      } else {
        show("Removed from saved homes.", "info");
      }
      router.refresh();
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
