"use client";

import { useState } from "react";

/** Copy the listing link (USER-04). Works without the clipboard API as a fallback. */
export function ShareButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={copy}
        className="inline-flex h-8 items-center rounded-sm border border-line bg-surface px-3 text-sm font-medium text-ink hover:border-brand hover:text-brand"
      >
        Copy link
      </button>
      <span role="status" aria-live="polite" className="text-[13px] text-ink-soft">
        {state === "copied"
          ? "Link copied. Send it to anyone."
          : state === "failed"
            ? "Copy did not work. Select the address bar and copy from there."
            : ""}
      </span>
    </div>
  );
}
