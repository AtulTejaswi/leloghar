import Link from "next/link";
import { requireUser } from "@/server/auth/require";

/** The owner's own area. Every page under here calls requireUser() itself too. */
export default async function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const user = await requireUser();

  return (
    <div className="flex flex-col gap-4 py-2">
      <nav aria-label="Owner area" className="flex flex-wrap items-center gap-4 border-b border-line pb-2 text-sm">
        <Link href="/dashboard/listings" className="font-medium text-ink hover:text-brand">
          My listings
        </Link>
        <span className="text-ink-faint">{user.name}</span>
      </nav>
      {children}
    </div>
  );
}
