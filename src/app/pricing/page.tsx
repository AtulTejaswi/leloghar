import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { isPaymentsEnabled } from "@/lib/payments";
import { isFeaturedActive } from "@/lib/featured";
import { formatDate, formatRupees } from "@/lib/format";
import { ButtonLink, Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { Checkout, type CheckoutPlan } from "@/components/payments/Checkout";

export const metadata: Metadata = { title: "Feature a listing" };

export default async function PricingPage({ searchParams }: PageProps<"/pricing">) {
  const params = await searchParams;
  const user = await getCurrentUser();
  const enabled = isPaymentsEnabled();

  const plans = await db.plan.findMany({
    where: { isActive: true, feature: "FEATURED_LISTING" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, description: true, pricePaise: true, billingCycle: true },
  });

  let listings: { id: string; title: string }[] = [];
  let featured: { id: string; title: string; featuredUntil: Date | null }[] = [];
  let publishedCount = 0;

  if (user) {
    const rows = await db.listing.findMany({
      where: { ownerId: user.id, status: "PUBLISHED" },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, featured: true, featuredUntil: true },
    });
    publishedCount = rows.length;
    listings = rows.filter((row) => !isFeaturedActive(row)).map((row) => ({ id: row.id, title: row.title }));
    featured = rows
      .filter((row) => isFeaturedActive(row))
      .map((row) => ({ id: row.id, title: row.title, featuredUntil: row.featuredUntil }));
  }

  const requested = typeof params.listingId === "string" ? params.listingId : undefined;
  const initialListingId = requested && listings.some((listing) => listing.id === requested) ? requested : undefined;
  const loginHref = `/login?next=${encodeURIComponent(
    requested ? `/pricing?listingId=${encodeURIComponent(requested)}` : "/pricing",
  )}`;

  const checkoutPlans: CheckoutPlan[] = plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    description: plan.description,
    pricePaise: plan.pricePaise,
    billingCycle: plan.billingCycle,
  }));

  return (
    <div className="flex flex-col gap-6 py-2">
      <PageHeader
        eyebrow="Paid placement"
        title="Feature your listing"
        description="Show one live home at the top of search results with a Sponsored label. The paid period ends on its own."
      />

      {!enabled ? (
        <Notice tone="warn">
          Online payments are not switched on yet. An admin needs to add the Razorpay keys before a listing can be
          featured.
        </Notice>
      ) : null}

      {plans.length === 0 ? (
        <EmptyState
          title="No plans yet"
          description="An admin can add a featured-listing plan in the Plans screen."
          action={
            user?.role === "ADMIN" ? (
              <ButtonLink href="/admin/plans" variant="secondary">
                Open plans
              </ButtonLink>
            ) : undefined
          }
        />
      ) : !user ? (
        <section className="flex flex-col gap-3">
          <ul className="grid gap-3 sm:grid-cols-2">
            {checkoutPlans.map((plan) => (
              <li key={plan.id}>
                <Card className="flex h-full flex-col gap-2 p-4">
                  <h2 className="text-lg font-medium text-ink">{plan.name}</h2>
                  <p className="num font-display text-3xl leading-tight text-accent-dark">
                    {formatRupees(Math.round(plan.pricePaise / 100))}
                    <span className="font-sans text-sm text-ink-soft">
                      {" "}
                      / {plan.billingCycle === "YEARLY" ? "year" : "month"}
                    </span>
                  </p>
                  {plan.description ? <p className="text-sm text-ink-soft">{plan.description}</p> : null}
                </Card>
              </li>
            ))}
          </ul>
          <div>
            <ButtonLink href={loginHref}>Log in to feature a listing</ButtonLink>
          </div>
        </section>
      ) : publishedCount === 0 ? (
        <EmptyState
          title="Publish a listing first"
          description="Only live listings can be featured. Post a property, get it approved, then come back here."
          action={
            <ButtonLink href="/dashboard/listings" variant="secondary">
              Open my listings
            </ButtonLink>
          }
        />
      ) : (
        <>
          {listings.length === 0 ? (
            <Notice tone="success">
              All your published listings are already featured. You can buy another period after a listing&apos;s
              featured date ends.
            </Notice>
          ) : (
            <Checkout
              plans={checkoutPlans}
              listings={listings}
              initialListingId={initialListingId}
              enabled={enabled}
              userName={user.name}
              userEmail={user.email ?? ""}
            />
          )}
        </>
      )}

      {featured.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg">Your featured listings</h2>
          <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface text-sm">
            {featured.map((listing) => (
              <li key={listing.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                <Link href={`/property/${listing.id}`} className="font-medium text-ink hover:text-brand">
                  {listing.title || "Untitled listing"}
                </Link>
                <span className="text-[13px] text-ink-soft">
                  Sponsored until {listing.featuredUntil ? formatDate(listing.featuredUntil) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {user ? (
        <p className="text-[13px] text-ink-soft">
          Want to see past payments and invoices?{" "}
          <Link href="/account/payments" className="font-medium text-brand hover:underline">
            Open payments and invoices
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
