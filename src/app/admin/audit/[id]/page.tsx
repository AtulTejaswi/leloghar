import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/require";
import { getAuditEvent } from "@/server/admin/queries";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Audit entry" };

/** One audit entry in full. Read only: there is no edit or delete path anywhere. */
export default async function AuditEntryPage({ params }: PageProps<"/admin/audit/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const event = await getAuditEvent(id);
  if (!event) notFound();

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader
        bordered={false}
        title="Audit entry"
        actions={
          <Link href="/admin/audit" className="text-sm text-brand hover:underline">
            Back to the log
          </Link>
        }
      />

      <p role="note" className="rounded-sm border border-line bg-surface px-3 py-2 text-[13px] text-ink-soft">
        This entry cannot be edited or deleted. To undo an action, do the opposite action; it appears as
        a second entry.
      </p>

      <dl className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
        {[
          ["When", formatDate(event.createdAt)],
          ["Action", event.action],
          ["Admin", event.actor ? `${event.actor.name} (${event.actor.email ?? "no email"})` : "system"],
          ["Actor role", event.actor?.role ?? "—"],
          ["Admin email at the time", event.actorEmail ?? "—"],
          ["What happened", event.summary],
          ["Entity", `${event.entityType} · ${event.entityId}`],
          ["IP address", event.ip ?? "—"],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:justify-between sm:gap-6">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="break-words text-right text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <section>
        <h3 className="text-base">Extra data</h3>
        {event.metadata ? (
          <pre className="mt-2 overflow-x-auto rounded-md border border-line bg-surface p-3 text-[12px] leading-relaxed">
            {JSON.stringify(event.metadata, null, 2)}
          </pre>
        ) : (
          <p className="mt-1 text-sm text-ink-soft">This action stored no extra data.</p>
        )}
      </section>

      {event.entityType === "LISTING" ? (
        <Link href={`/admin/listings/${event.entityId}`} className="text-sm font-medium text-brand hover:underline">
          Open the listing
        </Link>
      ) : null}
    </div>
  );
}
