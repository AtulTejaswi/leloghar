import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/admin/require";
import { getReport } from "@/server/admin/queries";
import { reportReasonLabel } from "@/server/admin/reasons";
import { statusLabel } from "@/server/listings/labels";
import { Button, PageHeader } from "@/components/ui";
import { formatDate } from "@/lib/format";
import { reviewReportAction } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Report" };

export default async function ReportPage({ params, searchParams }: PageProps<"/admin/reports/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const report = await getReport(id);
  if (!report) notFound();

  const error = typeof query.err === "string" ? query.err : null;
  const done = report.status === "RESOLVED" || report.status === "DISMISSED";

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <Link href="/admin/reports" className="text-sm text-brand hover:underline">
        ← Back to reports
      </Link>

      <PageHeader
        bordered={false}
        title="Report"
        description={`${reportReasonLabel[report.reason]} · ${report.status}`}
      />

      {error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      <section className="rounded-md border border-line bg-surface p-4 text-sm">
        <h2 className="text-lg">What was reported</h2>
        <p className="mt-1 text-ink">
          {reportReasonLabel[report.reason]} · <span className="text-ink-soft">{report.status}</span>
        </p>
        {report.comment ? <p className="mt-2 whitespace-pre-line text-ink">{report.comment}</p> : <p className="mt-2 text-ink-soft">No comment.</p>}
        <p className="mt-2 text-[13px] text-ink-soft">
          Sent by {report.reporter?.name ?? "a closed account"} on {formatDate(report.createdAt)}
        </p>
        {report.reviewedBy ? (
          <p className="text-[13px] text-ink-soft">
            Handled by {report.reviewedBy.name} on {report.reviewedAt ? formatDate(report.reviewedAt) : "—"}
          </p>
        ) : null}
        {report.outcome ? <p className="mt-2 text-ink">Outcome: {report.outcome}</p> : null}
      </section>

      <section className="rounded-md border border-line bg-surface p-4 text-sm">
        <h2 className="text-base font-medium">The listing</h2>
        {report.listing ? (
          <>
            <p className="mt-1 text-ink">
              {report.listing.title || "Untitled listing"} · {statusLabel[report.listing.status]}
            </p>
            <p className="text-ink-soft">Owner: {report.listing.owner?.name ?? "unknown"}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link href={`/admin/listings/${report.listing.id}`} className="text-brand hover:underline">
                Open the listing in admin
              </Link>
              <Link href={`/dashboard/listings/${report.listing.id}/preview`} className="text-ink-soft hover:text-brand">
                Owner preview
              </Link>
            </div>
          </>
        ) : (
          <p className="mt-1 text-ink-soft">The listing was deleted.</p>
        )}
      </section>

      {!done ? (
        <section className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
          <h2 className="text-lg">Outcome</h2>
          <form action={reviewReportAction} className="flex flex-col gap-3">
            <input type="hidden" name="reportId" value={report.id} />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="outcome" className="text-sm font-medium text-ink">
                What did you find?
              </label>
              <textarea
                id="outcome"
                name="outcome"
                rows={3}
                maxLength={600}
                defaultValue={report.outcome ?? ""}
                className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px] text-ink"
                placeholder="For example: called the owner, price was wrong, listing suspended."
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" name="status" value="RESOLVED" size="sm">
                Resolved
              </Button>
              <Button type="submit" name="status" value="DISMISSED" variant="secondary" size="sm">
                Dismiss
              </Button>
              <Button type="submit" name="status" value="IN_REVIEW" variant="ghost" size="sm">
                Keep open
              </Button>
            </div>
            <p className="text-[13px] text-ink-soft">Resolved and dismiss both need a written outcome.</p>
          </form>
        </section>
      ) : null}
    </div>
  );
}
