import Link from "next/link";
import { site } from "@/config/site";
import { getCurrentUser } from "@/server/auth/session";
import { logoutAction } from "@/app/actions/auth";

const navLink = "text-sm text-ink-soft hover:text-ink";

/** Header shows the logged-in state. Session data comes from the cookie, server-side. */
export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-brand">
          {site.name}
        </Link>

        <nav aria-label="Main" className="flex items-center gap-4">
          <Link href="/search?type=buy" className={navLink}>
            Buy
          </Link>
          <Link href="/search?type=rent" className={navLink}>
            Rent
          </Link>
          <Link href="/post" className={navLink}>
            Post a property
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          {user ? (
            <>
              <Link href="/account/profile" className="text-sm font-medium text-ink hover:text-brand">
                {user.name}
              </Link>
              <form action={logoutAction}>
                <button type="submit" className="text-sm text-ink-soft hover:text-ink">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={navLink}>
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-sm border border-brand bg-brand px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-dark"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
