import { PageHeader } from "@/components/ui";
import type { ReactNode } from "react";
import Link from "next/link";
import { site } from "@/config/site";

/**
 * Shared frame for the policy pages. The wording is plain on purpose.
 * A lawyer must review every page before launch (SRS 7.2).
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="mx-auto flex w-full max-w-[680px] flex-col gap-4 py-2">
      <PageHeader
        eyebrow="Policy"
        title={title}
        description={`Last updated ${site.legalUpdated}. This page is written in plain words. It applies to ${site.name} in ${site.city}.`}
      />

      <div className="legal-prose">{children}</div>

      <footer className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">
        Questions about this page? Write to{" "}
        <a href={`mailto:${site.supportEmail}`} className="text-brand hover:underline">
          {site.supportEmail}
        </a>
        . See also the{" "}
        <Link href="/terms" className="text-brand hover:underline">
          terms of use
        </Link>
        ,{" "}
        <Link href="/privacy" className="text-brand hover:underline">
          privacy notice
        </Link>{" "}
        and{" "}
        <Link href="/grievance" className="text-brand hover:underline">
          grievance page
        </Link>
        .
      </footer>
    </article>
  );
}
