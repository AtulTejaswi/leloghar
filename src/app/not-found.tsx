import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-dark">404</p>
      <h1 className="text-4xl">This page is not here</h1>
      <p className="max-w-md text-sm text-ink-soft">
        The link may be old, or the listing may be closed. Search again, or post a property.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-brand bg-brand px-4 text-[15px] font-medium text-white hover:bg-brand-dark"
        >
          Go home
        </Link>
        <Link
          href="/search?type=buy"
          className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-[15px] font-medium hover:border-brand hover:text-brand"
        >
          Search homes
        </Link>
      </div>
    </div>
  );
}
