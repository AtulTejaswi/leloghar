import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { agentQueue } from "@/server/admin/queries";
import { Button, EmptyState, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { reviewAgentApplicationAction } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Agent requests" };

export default async function AgentRequestsPage({ searchParams }: PageProps<"/admin/agents">) {
  await requireAdmin();
  const params = await searchParams;
  const tab = params.tab === "APPROVED" || params.tab === "REJECTED" ? params.tab : "PENDING";
  const applications = await agentQueue(tab);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader bordered={false} title="Agent requests" />

      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Saved. The request is in the audit log.
        </p>
      ) : null}
      {typeof params.err === "string" ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {params.err}
        </p>
      ) : null}

      <nav aria-label="Application filter" className="flex flex-wrap gap-2 text-sm">
        {[
          { value: "PENDING", label: "Waiting" },
          { value: "APPROVED", label: "Approved" },
          { value: "REJECTED", label: "Rejected" },
        ].map((option) => (
          <Link
            key={option.value}
            href={`/admin/agents?tab=${option.value}`}
            className={`rounded-sm border px-2.5 py-1 ${
              tab === option.value ? "border-brand bg-brand-soft text-brand-dark" : "border-line bg-surface hover:border-brand"
            }`}
          >
            {option.label}
          </Link>
        ))}
      </nav>

      {applications.length === 0 ? (
        <EmptyState
          title="Nothing here"
          description="A seeker or owner who asks for an agent account appears here for approval."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {applications.map((application) => (
            <li key={application.id} className="rounded-md border border-line bg-surface p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium text-ink">{application.agencyName}</p>
                <span className="text-[13px] text-ink-faint">
                  {application.status} · sent {formatDate(application.createdAt)}
                </span>
              </div>
              <p className="text-sm text-ink-soft">
                {application.user.name}
                {application.user.email ? ` · ${application.user.email}` : ""}
                {application.user.phone ? ` · ${application.user.phone}` : ""}
              </p>
              {application.reraNumber ? (
                <p className="mt-1 text-[13px] text-ink-soft">
                  RERA (as supplied): {application.reraNumber} · copied to the user profile on approval. Not independently verified.
                </p>
              ) : null}
              {application.contactNote ? <p className="mt-1 text-sm text-ink">{application.contactNote}</p> : null}
              {application.reviewReason ? (
                <p className="mt-1 text-[13px] text-ink-soft">
                  Note: {application.reviewReason} · {application.reviewedBy ?? "—"}
                </p>
              ) : null}

              {application.status === "PENDING" ? (
                <div className="mt-3 flex flex-col gap-2">
                  <form action={reviewAgentApplicationAction} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="applicationId" value={application.id} />
                    <input type="hidden" name="approve" value="1" />
                    <Button type="submit" size="sm">
                      Approve as agent
                    </Button>
                  </form>
                  <form action={reviewAgentApplicationAction} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="applicationId" value={application.id} />
                    <input type="hidden" name="approve" value="0" />
                    <input
                      name="reasonText"
                      required
                      minLength={3}
                      placeholder="Why reject?"
                      className="h-8 min-w-52 flex-1 rounded-sm border border-line bg-surface px-2 text-sm"
                    />
                    <Button type="submit" size="sm" variant="danger">
                      Reject
                    </Button>
                  </form>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
