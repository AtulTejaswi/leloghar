import Link from "next/link";
import { requireAdminRole } from "@/server/admin/require";
import { adminCounts } from "@/server/admin/queries";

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
    { href: "/admin/users", label: "Users" },
    { href: "/admin/taxonomy", label: "Taxonomy" },
    { href: "/admin/audit", label: "Audit log" },
  ];

  return (
    <div className="flex flex-col gap-5 py-2">
      <div className="border-b border-line pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-lg font-semibold text-ink">Admin</h1>
          <p className="text-[13px] text-ink-soft">
            {user.name} · <Link href="/" className="hover:text-brand">Back to site</Link>
          </p>
        </div>
        <nav aria-label="Admin" className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {links.map((link) => (
            <Link key={link.href} href={link.href} className="text-ink-soft hover:text-brand">
              {link.label}
              {link.count ? (
                <span className="ml-1 rounded-sm border border-warn/40 bg-[#fdf6e6] px-1.5 py-0.5 text-[11px] font-medium text-warn">
                  {link.count}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
