import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { auditPage } from "@/server/admin/queries";
import { EmptyState } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Audit log" };

/** Append only: this page shows entries and offers no edit or delete. */
export default async function AuditLogPage({ searchParams }: PageProps<"/admin/audit">) {
  await requireAdmin();
  const params = await searchParams;

  const action = typeof params.action === "string" ? params.action : "";
  const actorEmail = typeof params.actor === "string" ? params.actor : "";
  const before = typeof params.before === "string" ? params.before : undefined;

  const { rows, hasMore } = await auditPage({ action, actorEmail, before });

  const query = (extra: Record<string, string>) => {
    const search = new URLSearchParams();
    if (action) search.set("action", action);
    if (actorEmail) search.set("actor", actorEmail);
    for (const [key, value] of Object.entries(extra)) search.set(key, value);
    const text = search.toString();
    return `/admin/audit${text ? `?${text}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl">Audit log</h2>
        <p className="text-[13px] text-ink-soft">Newest first · entries cannot be edited or deleted</p>
      </div>

      <form method="get" action="/admin/audit" className="flex flex-wrap items-end gap-2">
        <div className="flex flex-col gap-1">
          <label htmlFor="action" className="text-[13px] text-ink-soft">
            Action contains
          </label>
          <input
            id="action"
            name="action"
            defaultValue={action}
            className="h-9 rounded-sm border border-line bg-surface px-2 text-sm"
            placeholder="LISTING_"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="actor" className="text-[13px] text-ink-soft">
            Admin email contains
          </label>
          <input
            id="actor"
            name="actor"
            defaultValue={actorEmail}
            className="h-9 rounded-sm border border-line bg-surface px-2 text-sm"
            placeholder="@"
          />
        </div>
        <button type="submit" className="h-9 rounded-sm border border-line bg-surface px-3 text-sm hover:border-brand">
          Filter
        </button>
        {action || actorEmail ? (
          <Link href="/admin/audit" className="text-sm text-brand hover:underline">
            Clear
          </Link>
        ) : null}
      </form>

      {rows.length === 0 ? (
        <EmptyState title="No entries" description="Every admin action writes a row here." />
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-ink-soft">
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Admin</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">What happened</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((event) => (
                <tr key={event.id} className="border-b border-line-soft last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-ink-soft">{formatDate(event.createdAt)}</td>
                  <td className="px-3 py-2 text-ink-soft">{event.actorEmail ?? "system"}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] text-ink">{event.action}</td>
                  <td className="px-3 py-2 text-ink">
                    <Link href={`/admin/audit/${event.id}`} className="hover:text-brand hover:underline">
                      {event.summary}
                    </Link>
                    <span className="ml-1 text-[12px] text-ink-faint">
                      ({event.entityType.toLowerCase()} {event.entityId.slice(-6)})
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {hasMore ? (
        <Link
          href={query({ before: rows[rows.length - 1].id })}
          className="self-start rounded-sm border border-line bg-surface px-3 py-1 text-sm hover:border-brand"
        >
          Older entries
        </Link>
      ) : null}
    </div>
  );
}
