"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Tabs } from "@/components/ui";

const items = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/favorites", label: "Favourites" },
  { href: "/account/saved-searches", label: "Saved searches" },
  { href: "/account/enquiries", label: "Enquiries sent" },
];

/** Left nav on desktop, a scrollable tab strip on phones. */
export function AccountNav() {
  const pathname = usePathname();
  const tabs = items.map((item) => ({
    ...item,
    active: pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));

  return (
    <>
      <Tabs label="Account" items={tabs} className="lg:hidden" />
      <nav aria-label="Account" className="hidden lg:block">
        <ul className="flex flex-col gap-1">
          {tabs.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`block rounded-[var(--radius-sm)] px-3 py-2 text-sm transition-colors duration-[var(--duration-fast)] ${
                  item.active
                    ? "bg-brand-soft font-medium text-brand-dark"
                    : "text-ink-soft hover:bg-brand-soft hover:text-brand-dark"
                }`}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-6 border-t border-line pt-4">
          <p className="px-3 text-caption font-semibold uppercase tracking-[0.16em] text-ink-faint">For owners</p>
          <Link
            href="/dashboard"
            className="mt-2 block rounded-[var(--radius-sm)] px-3 py-2 text-sm text-ink-soft transition-colors duration-[var(--duration-fast)] hover:bg-brand-soft hover:text-brand-dark"
          >
            Owner dashboard
          </Link>
        </div>
      </nav>
    </>
  );
}
