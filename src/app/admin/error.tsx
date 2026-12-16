"use client";

import Link from "next/link";
import { Button } from "@/components/ui";

/** If an admin page throws, the admin can try again without losing the session. */
export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="rounded-md border border-danger-border bg-danger-soft p-4">
      <p className="font-medium text-danger">This page did not load.</p>
      <p className="mt-1 text-sm text-ink-soft">
        Nothing was changed. Try again, or go back to the review queue.
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="secondary" onClick={reset}>
          Try again
        </Button>
        <Link
          href="/admin"
          className="inline-flex h-8 items-center rounded-sm border border-line bg-surface px-3 text-sm hover:border-brand"
        >
          Admin home
        </Link>
      </div>
    </div>
  );
}
