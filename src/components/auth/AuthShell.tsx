import { PageHeader } from "@/components/ui";
import type { ReactNode } from "react";
import Link from "next/link";
import { site } from "@/config/site";

/**
 * One frame for every auth screen: a narrow, left-aligned form column and a
 * short plain note beside it on desktop that says what an account is for.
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
    <div className="grid w-full gap-8 py-4 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:gap-16 lg:py-8">
      <section className="flex min-w-0 flex-col">
        <PageHeader bordered={false} title={title} description={intro} className="mb-6" />
        {children}
        {footer ? <div className="mt-5">{footer}</div> : null}
      </section>

      <aside className="hidden border-l border-line pl-10 lg:block" aria-label="About your account">
        <p className="text-caption font-semibold uppercase tracking-[0.16em] text-clay">About your account</p>
        <p className="mt-3 max-w-[22ch] font-display text-3xl leading-tight text-ink">
          One account for looking and for listing.
        </p>
        <ul className="mt-6 flex max-w-sm flex-col gap-3 text-sm text-ink-soft">
          <li>Save homes and searches, and come back to them on any device.</li>
          <li>Post a property for free. A person checks every new listing before it goes live.</li>
          <li>Your phone number stays hidden until you choose to show it. Each reveal is logged.</li>
        </ul>
        <p className="mt-6 text-sm text-ink-soft">
          <Link href="/" className="font-medium text-brand hover:underline">
            Back to {site.name}
          </Link>
        </p>
      </aside>
    </div>
  );
}
