import Link from "next/link";
import { site } from "@/config/site";

const linkClass = "hover:text-ink";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-6 text-sm text-ink-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            {site.name} — property in {site.city}. Listings are posted by owners and agents.
          </p>
          <a href={`mailto:${site.supportEmail}`} className={linkClass}>
            Contact
          </a>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-4 gap-y-1">
          <Link href="/privacy" className={linkClass}>
            Privacy notice
          </Link>
          <Link href="/terms" className={linkClass}>
            Terms of use
          </Link>
          <Link href="/listing-policy" className={linkClass}>
            Listing policy
          </Link>
          <Link href="/grievance" className={linkClass}>
            Grievance
          </Link>
          <Link href="/design" className={linkClass}>
            Design system
          </Link>
        </nav>

        <p className="text-[13px]">
          We list properties. We do not check title documents, and a listing is not a guarantee.
        </p>
      </div>
    </footer>
  );
}
