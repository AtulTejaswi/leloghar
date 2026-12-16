import type { Metadata } from "next";
import { requireAdmin } from "@/server/admin/require";
import { findUsers } from "@/server/admin/queries";
import { EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { setUserStatusAction } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireAdmin();
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q : "";
  const users = await findUsers(query);

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <PageHeader bordered={false} title="Users" />

      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved. The audit log has the entry.
        </p>
      ) : null}
      {typeof params.err === "string" ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {params.err}
        </p>
      ) : null}

      <form method="get" action="/admin/users" className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="q" className="text-[13px] text-ink-soft">
            Name, email or mobile number
          </label>
          <input
            id="q"
            name="q"
            defaultValue={query}
            className="h-9 min-w-64 rounded-sm border border-line bg-surface px-2 text-sm"
          />
        </div>
        <button type="submit" className="h-9 rounded-sm border border-line bg-surface px-3 text-sm hover:border-brand">
          Find
        </button>
      </form>

      {query && users.length === 0 ? (
        <EmptyState title="No match" description="Try the full email address or the last four digits of a number." />
      ) : null}

      {users.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line rounded-md border border-line bg-surface">
          {users.map((user) => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="font-medium text-ink">
                  {user.name} <span className="text-[13px] font-normal text-ink-soft">{user.role.toLowerCase()}</span>
                </p>
                <p className="text-[13px] text-ink-soft">
                  {[user.email, user.phone].filter(Boolean).join(" · ") || "No contact"} · joined {formatDate(user.createdAt)}
                </p>
                <p className="text-[13px] text-ink-faint">Status: {user.status.toLowerCase()}</p>
              </div>

              {user.status === "ACTIVE" ? (
                <form action={setUserStatusAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="suspend" value="1" />
                  <input type="hidden" name="returnQuery" value={query} />
                  <input
                    name="reasonText"
                    required
                    minLength={3}
                    placeholder="Why suspend?"
                    className="h-8 min-w-40 rounded-sm border border-line bg-surface px-2 text-sm"
                  />
                  <button type="submit" className="rounded-sm border border-danger px-2.5 py-1 text-sm text-danger hover:bg-danger hover:text-white">
                    Suspend
                  </button>
                </form>
              ) : user.status === "SUSPENDED" ? (
                <form action={setUserStatusAction}>
                  <input type="hidden" name="userId" value={user.id} />
                  <input type="hidden" name="suspend" value="0" />
                  <input type="hidden" name="returnQuery" value={query} />
                  <button type="submit" className="rounded-sm border border-line px-2.5 py-1 text-sm hover:border-brand">
                    Restore
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-[13px] text-ink-soft">
        Suspending a user ends every open session of that account at once. Their listings stay as they are.
      </p>
    </div>
  );
}
