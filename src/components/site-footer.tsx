import Link from "next/link";
import { site } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-soft">
        <p>
          {site.name} — property in {site.city}. Listings are posted by owners and agents.
        </p>
        <nav aria-label="Footer" className="flex gap-4">
          <Link href="/design" className="hover:text-ink">
            Design system
          </Link>
          <a href={`mailto:${site.supportEmail}`} className="hover:text-ink">
            Contact
          </a>
        </nav>
      </div>
    </footer>
  );
}
