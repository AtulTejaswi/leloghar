import Link from "next/link";

/** Page links keep every current filter in the URL, so a page can be shared. */
export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (candidate) => candidate === 1 || candidate === totalPages || Math.abs(candidate - page) <= 1,
  );

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1">
      {page > 1 ? (
        <Link href={buildHref(page - 1)} className="rounded-sm border border-line px-3 py-1 text-sm hover:border-brand">
          Previous
        </Link>
      ) : null}
      {pages.map((candidate, index) => {
        const previous = pages[index - 1];
        const gap = previous && candidate - previous > 1;
        return (
          <span key={candidate} className="flex items-center gap-1">
            {gap ? <span className="px-1 text-ink-faint">…</span> : null}
            <Link
              href={buildHref(candidate)}
              aria-current={candidate === page ? "page" : undefined}
              className={`rounded-sm border px-3 py-1 text-sm ${
                candidate === page ? "border-brand bg-brand-soft text-brand-dark" : "border-line hover:border-brand"
              }`}
            >
              {candidate}
            </Link>
          </span>
        );
      })}
      {page < totalPages ? (
        <Link href={buildHref(page + 1)} className="rounded-sm border border-line px-3 py-1 text-sm hover:border-brand">
          Next
        </Link>
      ) : null}
    </nav>
  );
}
