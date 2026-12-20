"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/favorites", label: "Favourites" },
  { href: "/account/saved-searches", label: "Saved searches" },
  { href: "/account/enquiries", label: "Enquiries sent" },
  { href: "/account/payments", label: "Payments" },
  { href: "/account/data", label: "Data & privacy" },
];

/** One nav: a scrollable tab strip on phones, a left column from lg. */
export function AccountNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Account">
      <ul className="flex gap-1 overflow-x-auto border-b border-line lg:flex-col lg:overflow-visible lg:border-b-0">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm transition-colors duration-[var(--duration-fast)] lg:min-h-0 lg:rounded-[var(--radius-sm)] lg:border-b-0 lg:py-2 ${
                  active
                    ? "border-brand font-medium text-brand-dark lg:bg-brand-soft"
                    : "border-transparent text-ink-soft hover:border-line hover:text-ink lg:hover:border-transparent lg:hover:bg-brand-soft lg:hover:text-brand-dark"
                }`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 hidden border-t border-line pt-4 lg:block">
        <p className="px-3 text-caption font-semibold uppercase tracking-[0.16em] text-ink-faint">For owners</p>
        <Link
          href="/dashboard"
          className="mt-2 block rounded-[var(--radius-sm)] px-3 py-2 text-sm text-ink-soft transition-colors duration-[var(--duration-fast)] hover:bg-brand-soft hover:text-brand-dark"
        >
          Owner dashboard
        </Link>
      </div>
    </nav>
  );
}
