import Link from "next/link";
import { site } from "@/config/site";
import { getCurrentUser } from "@/server/auth/session";
import { logoutAction } from "@/app/actions/auth";

const navLink = "rounded-sm px-1 py-1 text-sm text-ink-soft transition-colors hover:text-ink";

/** An arch, for the wordmark. Simple shapes only, no clip art. */
function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden className="text-brand">
        <path
          d="M4 21V11.2C4 6.7 7.6 3 12 3s8 3.7 8 8.2V21"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M9 21v-7.2c0-1.7 1.3-3 3-3s3 1.3 3 3V21" fill="none" stroke="currentColor" strokeWidth="1.8" />
      </svg>
      <span className="font-display text-[22px] leading-none tracking-tight text-ink-deep">{site.name}</span>
    </span>
  );
}

/** Header shows the logged-in state. Session data comes from the cookie, server-side. */
export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-page/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
        <Link href="/" aria-label={`${site.name}, home`} className="shrink-0">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 sm:flex">
          <Link href="/search?type=buy" className={navLink}>
            Buy
          </Link>
          <Link href="/search?type=rent" className={navLink}>
            Rent
          </Link>
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="hidden text-sm font-medium text-ink hover:text-brand sm:inline"
              >
                {user.name}
              </Link>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="h-9 rounded-[var(--radius-sm)] border border-line px-3 text-sm text-ink-soft hover:border-brand hover:text-brand"
                >
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden px-1 text-sm text-ink-soft hover:text-ink sm:inline">
                Log in
              </Link>
              <Link
                href="/signup"
                className="hidden h-9 items-center rounded-[var(--radius-sm)] border border-brand bg-brand px-3 text-sm font-medium text-white hover:bg-brand-dark sm:inline-flex"
              >
                Create account
              </Link>
            </>
          )}

          <Link
            href="/post"
            className="hidden h-9 items-center rounded-[var(--radius-sm)] border border-accent bg-accent px-3 text-sm font-medium text-[var(--color-ink-deep)] hover:bg-[#e6a52a] sm:inline-flex"
          >
            Post a property
          </Link>

          <details className="relative sm:hidden">
            <summary
              aria-label="Open menu"
              className="flex size-9 cursor-pointer list-none items-center justify-center rounded-[var(--radius-sm)] border border-line text-ink"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden>
                <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-52 rounded-[var(--radius-md)] border border-line bg-surface p-2 shadow-[var(--shadow-lift)]">
              <nav aria-label="Mobile" className="flex flex-col">
                <Link href="/search?type=buy" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                  Buy
                </Link>
                <Link href="/search?type=rent" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                  Rent
                </Link>
                <Link href="/post" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                  Post a property
                </Link>
                {user ? (
                  <Link href="/dashboard" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                    Your dashboard
                  </Link>
                ) : (
                  <>
                    <Link href="/login" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                      Log in
                    </Link>
                    <Link href="/signup" className="rounded-sm px-3 py-2 text-sm hover:bg-brand-soft">
                      Create account
                    </Link>
                  </>
                )}
              </nav>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
