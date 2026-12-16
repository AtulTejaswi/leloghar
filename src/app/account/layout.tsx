import { requireUser } from "@/server/auth/require";
import { AccountNav } from "./account-nav";

/** Account area: one left nav (tabs on phones) for every page under it. */
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="grid w-full gap-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0">
        <p className="mb-3 hidden truncate text-sm text-ink-soft lg:block">
          Signed in as <span className="font-medium text-ink">{user.email ?? user.phone ?? user.name}</span>
        </p>
        <div className="lg:sticky lg:top-6">
          <AccountNav />
        </div>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
