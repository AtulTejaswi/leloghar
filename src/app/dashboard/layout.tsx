import { requireUser } from "@/server/auth/require";
import { ActiveLink } from "@/components/active-link";

const item =
  "rounded-[var(--radius-sm)] px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-brand-soft hover:text-brand-dark";

/** Owner area: sidebar on desktop, a tab row on a phone. Owners, agents and admins only. */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);

  return (
    <div className="grid gap-6 py-2 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-col gap-3 rounded-[var(--radius-md)] border border-line bg-surface p-3">
          <div className="hidden border-b border-line pb-3 lg:block">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-[12px] text-ink-soft">Owner area</p>
          </div>
          <nav aria-label="Owner area" className="flex flex-wrap gap-1 lg:flex-col">
            <ActiveLink href="/dashboard" className={item}>
              Overview
            </ActiveLink>
            <ActiveLink href="/dashboard/listings" className={item}>
              My listings
            </ActiveLink>
            <ActiveLink href="/dashboard/leads" className={item}>
              Enquiries
            </ActiveLink>
            <ActiveLink href="/account/profile" className={item}>
              Profile
            </ActiveLink>
          </nav>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
