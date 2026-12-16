import Link from "next/link";

/** Page links keep every current filter in the URL, so a page can be shared. */
export function Pagination({
  page,
  totalPages,
  buildHref,
  total,
  pageSize,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
  /** Optional totals for the "Showing 1–12 of 87" line. */
  total?: number;
  pageSize?: number;
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (candidate) => candidate === 1 || candidate === totalPages || Math.abs(candidate - page) <= 1,
  );

  const item =
    "inline-flex h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm transition-colors duration-[var(--duration-fast)]";

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1.5">
        {page > 1 ? (
          <Link href={buildHref(page - 1)} className={`${item} border-line bg-surface hover:border-brand`}>
            Previous
          </Link>
        ) : null}

        {pages.map((candidate, index) => {
          const previous = pages[index - 1];
          const gap = previous && candidate - previous > 1;
          return (
            <span key={candidate} className="flex items-center gap-1.5">
              {gap ? <span className="px-1 text-ink-faint">…</span> : null}
              <Link
                href={buildHref(candidate)}
                aria-current={candidate === page ? "page" : undefined}
                aria-label={`Page ${candidate}`}
                className={`${item} ${
                  candidate === page
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface hover:border-brand"
                }`}
              >
                {candidate}
              </Link>
            </span>
          );
        })}

        {page < totalPages ? (
          <Link href={buildHref(page + 1)} className={`${item} border-line bg-surface hover:border-brand`}>
            Next
          </Link>
        ) : null}
      </nav>
      {total !== undefined && pageSize ? (
        <p className="num text-[13px] text-ink-soft">
          {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
        </p>
      ) : null}
    </div>
  );
}
