"use client";

import Link from "next/link";
import { Button, PageHeader } from "@/components/ui";

/** Friendly fallback. The error text itself is never shown to a visitor. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <PageHeader
        bordered={false}
        eyebrow="Something broke"
        title="This page did not load"
        description="The problem is on our side, not yours. Try again, or go back to the home page."
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button onClick={reset}>Try again</Button>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-[15px] font-medium hover:border-brand hover:text-brand"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
