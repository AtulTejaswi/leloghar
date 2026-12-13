import Link from "next/link";
import { requireUser } from "@/server/auth/require";

const link =
  "rounded-full px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-brand-soft hover:text-brand-dark";

/** Account area: one header, one sub-navigation for every page under it. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex flex-col gap-5 py-2">
      <header className="flex flex-col gap-3 border-b border-line pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-3xl">Your account</h1>
          <p className="text-sm text-ink-soft">{user.email ?? user.phone ?? user.name}</p>
        </div>
        <nav aria-label="Account" className="flex flex-wrap gap-1">
          <Link href="/account/profile" className={link}>
            Profile
          </Link>
          <Link href="/account/enquiries" className={link}>
            Enquiries
          </Link>
          <Link href="/account/favorites" className={link}>
            Saved homes
          </Link>
          <Link href="/account/saved-searches" className={link}>
            Saved searches
          </Link>
          <Link href="/dashboard" className={link}>
            Owner dashboard
          </Link>
        </nav>
      </header>
      {children}
    </div>
  );
}
