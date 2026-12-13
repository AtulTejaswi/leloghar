import type { ReactNode } from "react";
import Link from "next/link";
import { site } from "@/config/site";

/**
 * Shared frame for the policy pages. The wording is plain on purpose.
 * A lawyer must review every page before launch (SRS 7.2).
 */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="max-w-3xl py-2">
      <h1 className="text-2xl">{title}</h1>
      <p className="mt-1 text-sm text-ink-soft">
        Last updated {site.legalUpdated}. This page is written in plain words. It applies to{" "}
        {site.name} in {site.city}.
      </p>
      <div className="mt-5 flex flex-col gap-4 text-[15px] text-ink [&_a]:text-brand [&_a:hover]:underline [&_h2]:mt-2 [&_h2]:text-lg [&_li]:mt-1 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
      <p className="mt-8 border-t border-line pt-4 text-sm text-ink-soft">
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
      </p>
    </article>
  );
}
