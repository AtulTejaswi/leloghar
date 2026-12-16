import Link from "next/link";
import type { ReactNode } from "react";

type Tone = "neutral" | "brand" | "accent";

const tones: Record<Tone, string> = {
  neutral: "border-line bg-surface text-ink-soft",
  brand: "border-brand/25 bg-brand-soft text-brand-dark",
  accent: "border-accent-border bg-accent-soft text-accent-dark",
};

const base = "inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-[13px]";

export function Chip({ children, tone = "neutral" }: { children: ReactNode; tone?: Tone }) {
  return <span className={`${base} ${tones[tone]}`}>{children}</span>;
}

/** Removable active-filter chip. It is a plain link, so it works without JavaScript. */
export function FilterChip({
  href,
  children,
  removeLabel,
  tone = "brand",
}: {
  href: string;
  children: ReactNode;
  removeLabel?: string;
  tone?: Tone;
}) {
  return (
    <Link
      href={href}
      className={`${base} ${tones[tone]} transition-colors duration-[var(--duration-fast)] hover:border-brand hover:bg-brand hover:text-white`}
    >
      {children}
      <span aria-hidden>×</span>
      <span className="sr-only">{removeLabel ?? "Remove this filter"}</span>
    </Link>
  );
}

/** Toggle chip around a checkbox, for amenities and quick filters. */
export function ToggleChip({
  label,
  name,
  value,
  defaultChecked,
}: {
  label: string;
  name: string;
  value: string;
  defaultChecked?: boolean;
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-ink transition-colors duration-[var(--duration-fast)] has-checked:border-brand has-checked:bg-brand-soft has-checked:text-brand-dark hover:border-brand">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="size-4 accent-brand" />
      {label}
    </label>
  );
}
