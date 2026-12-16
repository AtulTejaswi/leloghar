"use client";

import { useState, type ReactNode } from "react";
import { Icon, Sheet } from "@/components/ui";

/** Phone filters: one button with the active count, opening the form in a bottom sheet. */
export function MobileFilters({ count, children }: { count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium text-ink transition-colors duration-[var(--duration-fast)] hover:border-brand"
      >
        <Icon name="sliders" size={16} />
        Filters
        {count > 0 ? (
          <span className="num rounded-full bg-brand px-1.5 text-[12px] text-white">{count}</span>
        ) : null}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filters">
        {children}
      </Sheet>
    </>
  );
}
