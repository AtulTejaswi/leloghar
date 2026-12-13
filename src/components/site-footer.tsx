import Link from "next/link";
import { site } from "@/config/site";

const groupTitle = "text-[11px] font-semibold uppercase tracking-[0.14em] text-accent";
const linkClass = "text-sm text-[#e8e2d6] transition-colors hover:text-white";

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[var(--color-ink-deep)] text-[#e8e2d6]">
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <p className="font-display text-3xl leading-none text-[#fbf6ee]">{site.name}</p>
          <p className="max-w-xs text-sm text-[#c9c2b5]">
            Property in {site.city}. Listings are posted by owners and agents.
          </p>
          <a href={`mailto:${site.supportEmail}`} className="text-sm underline underline-offset-4 hover:text-white">
            {site.supportEmail}
          </a>
        </div>

        <nav aria-label="Explore" className="flex flex-col gap-2">
          <p className={groupTitle}>Explore</p>
          <Link href="/search?type=buy" className={linkClass}>
            Buy homes
          </Link>
          <Link href="/search?type=rent" className={linkClass}>
            Rent homes
          </Link>
          <Link href="/post" className={linkClass}>
            Post a property
          </Link>
        </nav>

        <nav aria-label="Policies" className="flex flex-col gap-2">
          <p className={groupTitle}>Policies</p>
          <Link href="/privacy" className={linkClass}>
            Privacy notice
          </Link>
          <Link href="/terms" className={linkClass}>
            Terms of use
          </Link>
          <Link href="/listing-policy" className={linkClass}>
            Listing policy
          </Link>
        </nav>

        <nav aria-label="Help" className="flex flex-col gap-2">
          <p className={groupTitle}>Help</p>
          <Link href="/grievance" className={linkClass}>
            Grievance
          </Link>
          <Link href="/design" className={linkClass}>
            Design system
          </Link>
          <a href={`mailto:${site.supportEmail}`} className={linkClass}>
            Contact
          </a>
        </nav>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto w-full max-w-[1200px] px-4 py-4 text-[13px] text-[#b7b0a3] sm:px-6">
          We list properties. We do not check title documents, and a listing is not a guarantee.
        </div>
      </div>
    </footer>
  );
}
