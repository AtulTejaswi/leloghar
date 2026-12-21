import Link from "next/link";
import { site } from "@/config/site";
import { footerLandingLinks } from "@/server/listings/landing";

const groupTitle = "text-[11px] font-semibold uppercase tracking-[0.14em] text-accent";
const linkClass = "inline-flex min-h-8 items-center text-sm text-on-dark transition-colors hover:text-white";

export async function SiteFooter() {
  const { cityLinks, localityLinks, budgetLinks } = await footerLandingLinks();

  return (
    <footer className="mt-16 bg-ink-deep text-on-dark">
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <p className="font-display text-3xl leading-none text-page">{site.name}</p>
          <p className="max-w-xs text-sm text-on-dark-soft">
            Property in {site.city}. Listings are posted by owners and agents.
          </p>
          <a href={`mailto:${site.supportEmail}`} className="text-sm underline underline-offset-4 hover:text-white">
            {site.supportEmail}
          </a>
          <p className="text-sm text-on-dark-soft">
            Grievance officer:{" "}
            <Link href="/grievance" className="underline underline-offset-4 hover:text-white">
              grievance page
            </Link>
          </p>
        </div>

        <nav aria-label="Search by locality" className="flex flex-col gap-2">
          <p className={groupTitle}>Search by locality</p>
          {localityLinks.length > 0 ? (
            localityLinks.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))
          ) : (
            <Link href="/search?type=buy" className={linkClass}>
              All homes
            </Link>
          )}
        </nav>

        <nav aria-label="Popular searches" className="flex flex-col gap-2">
          <p className={groupTitle}>Popular searches</p>
          {cityLinks.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          {budgetLinks.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
        </nav>

        <nav aria-label="For owners" className="flex flex-col gap-2">
          <p className={groupTitle}>For owners</p>
          <Link href="/post" className={linkClass}>
            Post a property
          </Link>
          <Link href="/dashboard/listings" className={linkClass}>
            My listings
          </Link>
          <Link href="/pricing" className={linkClass}>
            Feature a listing
          </Link>
          <Link href="/listing-policy" className={linkClass}>
            Listing policy
          </Link>
        </nav>

        <nav aria-label="Help and legal" className="flex flex-col gap-2">
          <p className={groupTitle}>Help and legal</p>
          <Link href="/grievance" className={linkClass}>
            Grievance
          </Link>
          <Link href="/privacy" className={linkClass}>
            Privacy notice
          </Link>
          <Link href="/terms" className={linkClass}>
            Terms of use
          </Link>
          {process.env.NODE_ENV !== "production" ? (
            <Link href="/design" className={linkClass}>
              Design system
            </Link>
          ) : null}
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-4 text-[13px] text-on-dark-faint sm:px-6">
          We list properties. We do not check title documents, and a listing is not a guarantee.
        </div>
      </div>
    </footer>
  );
}
