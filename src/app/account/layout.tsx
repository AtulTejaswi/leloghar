import { AccountNav } from "./account-nav";

/** Account area: one nav (left column on desktop, tabs on phones) for every page under it. */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid w-full gap-6 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
      <div className="min-w-0 lg:sticky lg:top-6 lg:self-start">
        <AccountNav />
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
