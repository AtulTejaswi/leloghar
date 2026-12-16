"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Desktop header links with an active underline and aria-current (plan Phase 3).
 * Kept in a small client island so the search type can be read from the URL.
 */
export function HeaderNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  const type = params.get("type");
  const onSearch = pathname === "/search";

  const links = [
    { href: "/search?type=buy", label: "Buy", active: onSearch && type !== "rent" },
    { href: "/search?type=rent", label: "Rent", active: onSearch && type === "rent" },
  ];

  return (
    <nav aria-label="Main" className="hidden items-center gap-5 sm:flex">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={link.active ? "page" : undefined}
          className={`border-b-2 pb-0.5 text-sm transition-colors duration-[var(--duration-fast)] ${
            link.active
              ? "border-brand font-medium text-ink"
              : "border-transparent text-ink-soft hover:border-line hover:text-ink"
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
