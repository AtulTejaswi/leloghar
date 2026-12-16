import type { Metadata } from "next";
import Link from "next/link";
import type { ReportStatus } from "@prisma/client";
import { requireAdmin } from "@/server/admin/require";
import { reportQueue } from "@/server/admin/queries";
import { reportReasonLabel } from "@/server/admin/reasons";
import { statusLabel } from "@/server/listings/labels";
import { EmptyState, Pagination } from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Reports" };

const TABS: { value: ReportStatus | "ALL"; label: string }[] = [
  { value: "OPEN", label: "Open" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
  { value: "ALL", label: "All" },
];

function parseStatus(value: string | string[] | undefined): ReportStatus | undefined {
  if (value === "ALL") return undefined;
  const found = TABS.find((tab) => tab.value === value);
  return found && found.value !== "ALL" ? found.value : "OPEN";
}

export default async function ReportsPage({ searchParams }: PageProps<"/admin/reports">) {
  await requireAdmin();
  const params = await searchParams;
  const status = parseStatus(params.status);
  const page = Math.max(1, Number(params.page ?? 1) || 1);
  const { rows, total, pageSize } = await reportQueue(status, page);
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl">Reports</h2>
        <p className="text-[13px] text-ink-soft">
          {total} report{total === 1 ? "" : "s"} · oldest first
        </p>
      </div>

      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Outcome saved.
        </p>
      ) : null}

      <nav aria-label="Report filter" className="flex flex-wrap gap-2 text-sm">
        {TABS.map((tab) => (
          <Link
            key={tab.value}
            href={`/admin/reports?status=${tab.value}`}
            className={`rounded-sm border px-2.5 py-1 ${
              (status ?? "ALL") === tab.value
                ? "border-brand bg-brand-soft text-brand-dark"
                : "border-line bg-surface hover:border-brand"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <EmptyState title="No reports here" description="Reports sent by users land on this page." />
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((report) => (
            <li key={report.id} className="rounded-md border border-line bg-surface p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link href={`/admin/reports/${report.id}`} className="font-medium text-ink hover:text-brand">
                  {reportReasonLabel[report.reason]}
                  {report.listing ? ` · ${report.listing.title || "Untitled listing"}` : ""}
                </Link>
                <span className="text-[13px] text-ink-faint">
                  {report.status} · {formatDate(report.createdAt)}
                </span>
              </div>
              <p className="text-sm text-ink-soft">
                By {report.reporter?.name ?? "closed account"}
                {report.listing ? ` · listing is ${statusLabel[report.listing.status].toLowerCase()}` : ""}
              </p>
              {report.comment ? <p className="mt-1 text-sm text-ink">{report.comment}</p> : null}
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        buildHref={(next) => `/admin/reports?status=${status ?? "ALL"}&page=${next}`}
      />
    </div>
  );
}
