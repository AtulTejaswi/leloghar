import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Badge, ButtonLink, EmptyState, PageHeader } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";

export const metadata: Metadata = { title: "Payments and invoices" };

const paymentStatus: Record<string, { label: string; tone: "neutral" | "brand" | "warn" | "danger" | "success" }> = {
  PENDING: { label: "Pending", tone: "warn" },
  SUCCESS: { label: "Paid", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

const invoiceStatus: Record<string, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
};

const refundStatus: Record<string, string> = {
  CREATED: "Started",
  PROCESSED: "Refunded",
  FAILED: "Failed",
};

export default async function AccountPaymentsPage() {
  const user = await requireUser();

  const [payments, invoices] = await Promise.all([
    db.payment.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        plan: { select: { name: true } },
        listing: { select: { id: true, title: true } },
        refunds: { orderBy: { createdAt: "desc" } },
      },
    }),
    db.invoice.findMany({
      where: { userId: user.id },
      orderBy: { issuedAt: "desc" },
      include: { plan: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        bordered={false}
        title="Payments and invoices"
        description="Every payment, refund and invoice for your account."
        actions={
          <ButtonLink href="/pricing" variant="secondary" size="sm">
            Feature a listing
          </ButtonLink>
        }
      />

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Payments</h2>
        {payments.length === 0 ? (
          <EmptyState
            title="No payments yet"
            description="When you feature a listing, the payment and its invoice appear here."
            action={
              <ButtonLink href="/pricing" variant="secondary">
                See featured listing plans
              </ButtonLink>
            }
          />
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface">
            {payments.map((payment) => {
              const status = paymentStatus[payment.status] ?? { label: payment.status, tone: "neutral" as const };
              return (
                <li key={payment.id} className="flex flex-col gap-2 px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium text-ink">
                        {payment.plan?.name ?? "Listing plan"}
                        {payment.listing ? ` · ${payment.listing.title || "Untitled listing"}` : ""}
                      </p>
                      <p className="mt-0.5 text-[13px] text-ink-soft">
                        <span className="num">{formatDate(payment.createdAt)}</span>
                        {payment.receiptNumber ? (
                          <>
                            {" "}
                            · Receipt <span className="num">{payment.receiptNumber}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="num font-medium text-ink">
                        {formatRupees(Math.round(payment.amountPaise / 100))}
                      </span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                  </div>
                  {payment.errorMessage ? <p className="text-[13px] text-danger">{payment.errorMessage}</p> : null}
                  {payment.listing && payment.status === "SUCCESS" ? (
                    <Link
                      href={`/property/${payment.listing.id}`}
                      className="w-fit text-[13px] font-medium text-brand hover:underline"
                    >
                      Open listing
                    </Link>
                  ) : null}
                  {payment.refunds.length > 0 ? (
                    <ul className="flex flex-col gap-1 rounded-[var(--radius-sm)] bg-page px-3 py-2 text-[13px]">
                      {payment.refunds.map((refund) => (
                        <li key={refund.id} className="flex flex-wrap justify-between gap-2">
                          <span>
                            Refund {refundStatus[refund.status] ?? refund.status}
                            {refund.reason ? ` · ${refund.reason}` : ""}
                          </span>
                          <span className="num">
                            {formatRupees(Math.round(refund.amountPaise / 100))} · {formatDate(refund.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Invoices</h2>
        {invoices.length === 0 ? (
          <p className="text-sm text-ink-soft">No invoices yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-[var(--radius-md)] border border-line bg-surface text-sm">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <div>
                  <p className="font-medium text-ink">{invoice.plan?.name ?? "Listing plan"}</p>
                  <p className="text-[13px] text-ink-soft">
                    Issued <span className="num">{formatDate(invoice.issuedAt)}</span>
                    {invoice.paidAt ? (
                      <>
                        {" "}
                        · Paid <span className="num">{formatDate(invoice.paidAt)}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="num font-medium text-ink">
                    {formatRupees(Math.round(invoice.amountPaise / 100))}
                  </span>
                  <Badge tone={invoice.status === "PAID" ? "success" : "neutral"}>
                    {invoiceStatus[invoice.status] ?? invoice.status}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
