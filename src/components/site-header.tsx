import { Suspense } from "react";
import Link from "next/link";
import { site } from "@/config/site";
import { getCurrentUser } from "@/server/auth/session";
import { db } from "@/server/db";
import { ButtonLink, Menu } from "@/components/ui";
import { ActiveLink } from "@/components/active-link";
import { logoutAction } from "@/app/actions/auth";
import { HeaderNav } from "./header-nav";
import { HeaderSearch } from "./header-search";
import { MobileMenu } from "./mobile-menu";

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
  const [savedCount, localities] = await Promise.all([
    user ? db.favorites.count({ where: { userId: user.id, listing: { status: "PUBLISHED" } } }) : Promise.resolve(0),
    db.locality.findMany({
      where: { isActive: true, city: { name: site.city } },
      orderBy: { name: "asc" },
      select: { slug: true, name: true },
      take: 40,
    }),
  ]);

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-page/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1200px] items-center gap-3 px-4 py-2.5 sm:gap-5 sm:px-6">
        <Link href="/" aria-label={`${site.name}, home`} className="shrink-0">
          <Wordmark />
        </Link>

        <Suspense fallback={null}>
          <HeaderNav />
        </Suspense>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <HeaderSearch localities={localities} />

          {user ? (
            <>
              <ActiveLink
                href="/post"
                className="hidden text-sm text-ink-soft transition-colors duration-[var(--duration-fast)] hover:text-ink sm:inline"
              >
                Post a property
              </ActiveLink>
              <ActiveLink
                href="/account/favorites"
                className="hidden min-h-11 items-center gap-1.5 text-sm text-ink-soft transition-colors duration-[var(--duration-fast)] hover:text-ink sm:inline-flex"
              >
                Saved
                {savedCount > 0 ? (
                  <span className="num rounded-full bg-brand-soft px-2 text-[12px] text-brand-dark">{savedCount}</span>
                ) : null}
              </ActiveLink>
              <div className="hidden sm:block">
                <Menu
                  label="Your account"
                  trigger={<span className="max-w-32 truncate">{user.name}</span>}
                  items={[
                    { label: "My listings", href: "/dashboard/listings" },
                    { label: "Enquiries", href: "/dashboard/leads" },
                    { label: "Profile", href: "/account/profile" },
                  ]}
                  footer={
                    <form action={logoutAction}>
                      <button
                        type="submit"
                        role="menuitem"
                        className="flex min-h-11 w-full items-center rounded-[var(--radius-sm)] px-3 text-left text-sm text-ink-soft hover:bg-brand-soft"
                      >
                        Log out
                      </button>
                    </form>
                  }
                />
              </div>
            </>
          ) : (
            <>
              <ActiveLink
                href="/login"
                className="hidden min-h-11 items-center px-1 text-sm text-ink-soft transition-colors duration-[var(--duration-fast)] hover:text-ink sm:inline-flex"
              >
                Log in
              </ActiveLink>
              <ButtonLink href="/post" size="sm" className="hidden sm:inline-flex">
                Post a property
              </ButtonLink>
            </>
          )}
        </div>

        <MobileMenu user={user ? { name: user.name } : null} savedCount={savedCount} />
      </div>
    </header>
  );
}
