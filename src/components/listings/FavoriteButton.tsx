"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useToast } from "@/components/ui";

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

  async function toggle() {
    setBusy(true);
    try {
      const response = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId }),
      });
      const result = (await response.json()) as { success?: boolean; favorited?: boolean; error?: string };
      if (!response.ok || !result.success) {
        show(result.error ?? "Could not save this home.", "error");
        return;
      }
      setSaved(Boolean(result.favorited));
      show(result.favorited ? "Saved to your home." : "Removed from saved homes.", "success");
      // Let server-rendered lists (saved homes, search) show the new state.
      router.refresh();
    } catch {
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
      className={`inline-flex size-9 items-center justify-center rounded-full border border-line bg-surface/90 text-ink shadow-[var(--shadow-card)] transition-colors hover:border-brand hover:text-brand disabled:opacity-60 ${
        saved ? "text-clay" : ""
      }`}
    >
      <Heart className="size-4" aria-hidden fill={saved ? "currentColor" : "none"} strokeWidth={1.75} />
    </button>
  );
}
