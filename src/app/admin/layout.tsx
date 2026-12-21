import Link from "next/link";
import { requireAdminRole } from "@/server/admin/require";
import { adminCounts } from "@/server/admin/queries";
import { PageHeader } from "@/components/ui";
import { ActiveLink } from "@/components/active-link";

const link = "rounded-full px-3 py-1.5 text-sm text-ink-soft transition-colors hover:bg-brand-soft hover:text-brand-dark";

/**
 * The admin area has its own thin layout. The role check here is the role only:
 * the second factor is checked by each page, because the 2FA page itself lives
 * under this layout and must stay reachable.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireAdminRole();
  const counts = await adminCounts();

  const links: { href: string; label: string; count?: number }[] = [
    { href: "/admin/listings", label: "Review queue", count: counts.pending },
    { href: "/admin/reports", label: "Reports", count: counts.openReports },
    { href: "/admin/agents", label: "Agent requests", count: counts.agentApplications },
    { href: "/admin/verifications", label: "Visit verifications", count: counts.verificationRequests },
    { href: "/admin/users", label: "Users" },
    { href: "/admin/taxonomy", label: "Taxonomy" },
    { href: "/admin/audit", label: "Audit log" },
    { href: "/admin/plans", label: "Plans" },
  ];

  return (
    <div className="flex flex-col gap-5 py-2">
      <PageHeader
        level={2}
        title="Admin"
        description={`Signed in as ${user.name}. The second factor is asked once per browser.`}
        actions={
          <Link href="/" className="text-sm text-brand hover:underline">
            Back to site
          </Link>
        }
      />
      <div>
        <nav aria-label="Admin" className="flex flex-wrap gap-1">
          {links.map((item) => (
            <ActiveLink key={item.href} href={item.href} exact={false} className={link}>
              {item.label}
              {item.count ? (
                <span className="ml-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[11px] font-medium text-ink-deep">
                  {item.count}
                </span>
              ) : null}
            </ActiveLink>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
