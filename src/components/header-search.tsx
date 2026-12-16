"use client";

import { usePathname } from "next/navigation";
import { site } from "@/config/site";
import { Icon } from "@/components/ui";

/** Compact locality picker in the header on every page except the home page. */
export function HeaderSearch({ localities }: { localities: { slug: string; name: string }[] }) {
  const pathname = usePathname();
  if (pathname === "/") return null;

  return (
    <form
      method="get"
      action="/search"
      className="hidden items-center gap-1 rounded-[var(--radius-sm)] border border-line bg-surface pl-2.5 focus-within:border-brand lg:flex"
    >
      <input type="hidden" name="type" value="buy" />
      <label htmlFor="header-search-locality" className="sr-only">
        Search by locality
      </label>
      <select
        id="header-search-locality"
        name="locality"
        defaultValue=""
        className="h-9 max-w-36 bg-transparent text-sm text-ink-soft outline-none"
      >
        <option value="">Anywhere in {site.city}</option>
        {localities.map((locality) => (
          <option key={locality.slug} value={locality.slug}>
            {locality.name}
          </option>
        ))}
      </select>
      <button
        type="submit"
        aria-label="Search homes"
        className="inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] text-ink-soft transition-colors duration-[var(--duration-fast)] hover:text-brand"
      >
        <Icon name="search" size={16} />
      </button>
    </form>
  );
}
