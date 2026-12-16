import Link from "next/link";

export type TabItem = { href: string; label: string; active?: boolean; count?: number };

/** Link tabs that keep the current state in the URL. Works without JavaScript. */
export function Tabs({ items, label, className = "" }: { items: TabItem[]; label: string; className?: string }) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="flex gap-1 overflow-x-auto border-b border-line">
        {items.map((item) => (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-3 text-sm transition-colors duration-[var(--duration-fast)] ${
                item.active
                  ? "border-brand font-medium text-brand-dark"
                  : "border-transparent text-ink-soft hover:border-line hover:text-ink"
              }`}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="num rounded-full bg-well px-1.5 text-[11px] text-ink-soft">{item.count}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
