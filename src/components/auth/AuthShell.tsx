import { PageHeader } from "@/components/ui";
import type { ReactNode } from "react";
import Link from "next/link";
import { site } from "@/config/site";

/**
 * One frame for every account screen: a warm brand panel on the left, the form
 * on the right. On a phone the panel becomes a short header.
 */
export function AuthShell({
  title,
  intro,
  children,
  footer,
}: {
  title: string;
  intro: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid gap-6 py-2 lg:grid-cols-[0.9fr_1fr] lg:gap-10">
      <section className="relative overflow-hidden rounded-[var(--radius-lg)] bg-ink-deep px-5 py-6 text-page sm:px-8 sm:py-10 lg:min-h-[460px]">
        <div aria-hidden className="pointer-events-none absolute -right-16 bottom-0 w-72 opacity-25">
          <svg viewBox="0 0 300 260" fill="none" className="h-full w-full">
            <path d="M20 260V140a70 70 0 0 1 140 0v120" stroke="var(--color-accent)" strokeWidth="18" />
            <path d="M140 260V140a70 70 0 0 1 140 0v120" stroke="var(--color-brand-soft)" strokeWidth="18" />
          </svg>
        </div>

        <div className="relative flex h-full flex-col gap-4">
          <Link href="/" className="font-display text-3xl leading-none text-page">
            {site.name}
          </Link>
          <p className="max-w-[16ch] font-display text-3xl leading-tight sm:text-4xl">
            Homes in {site.city}, checked by a person.
          </p>
          <p className="mt-auto max-w-xs text-sm text-on-dark-soft">
            Posting is free. Every new listing is reviewed before it goes live.
          </p>
        </div>
      </section>

      <section className="flex flex-col justify-center">
        <PageHeader bordered={false} title={title} description={intro} className="mb-5" />
        <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
          {children}
        </div>
        {footer ? <div className="mt-4">{footer}</div> : null}
      </section>
    </div>
  );
}
