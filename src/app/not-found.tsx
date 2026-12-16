import Link from "next/link";
import { Button, ButtonLink, PageHeader } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <div className="flex flex-col items-start gap-3 py-16">
      <PageHeader
        bordered={false}
        eyebrow="404"
        title="This page is not here"
        description="The link may be old, or the listing may be closed. Search again, or post a property."
      />
      <form method="get" action="/search" className="mt-2 flex w-full max-w-md flex-wrap items-end gap-2">
        <input type="hidden" name="type" value="buy" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor="not-found-locality" className="text-small font-medium text-ink">
            Locality
          </label>
          <input
            id="not-found-locality"
            name="locality"
            placeholder="For example: baner"
            className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px]"
          />
        </div>
        <Button type="submit">Search homes</Button>
      </form>
      <div className="mt-2 flex flex-wrap gap-2">
        <ButtonLink href="/" variant="secondary">
          Go home
        </ButtonLink>
        <Link href="/search?type=rent" className="inline-flex min-h-11 items-center text-sm font-medium text-brand hover:underline">
          Homes for rent
        </Link>
      </div>
    </div>
  );
}
