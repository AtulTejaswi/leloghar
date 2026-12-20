import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { db } from "@/server/db";
import { Badge, Button, EmptyState, PageHeader } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";
import { createPlanAction } from "@/app/admin/actions/plans";
import { isPaymentsEnabled } from "@/lib/payments";

export const metadata: Metadata = { title: "Plans" };

const cell = "px-3 py-2";

/** Plans, payments, refunds and webhook events for paid featured listings. */
export default async function PlansPage({ searchParams }: PageProps<"/admin/plans">) {
  await requireAdmin();
  const params = await searchParams;

  const [plans, payments, entitlements, invoices, refunds, webhookEvents] = await Promise.all([
    db.plan.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { entitlements: true, payments: true } } },
    }),
    db.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        user: { select: { name: true } },
        plan: { select: { name: true } },
        listing: { select: { title: true } },
      },
    }),
    db.entitlement.findMany({
      where: { isActive: true },
      orderBy: { startedAt: "desc" },
      take: 10,
      include: { user: { select: { name: true } }, plan: { select: { name: true } } },
    }),
    db.invoice.findMany({
      where: { status: "PENDING" },
      orderBy: { issuedAt: "desc" },
      take: 10,
      include: { user: { select: { name: true } } },
    }),
    db.refund.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { payment: { select: { amountPaise: true, user: { select: { name: true } } } } },
    }),
    db.paymentWebhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 10 }),
  ]);

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Plans"
        description={
          isPaymentsEnabled()
            ? "Razorpay is connected. Checkout is live at /pricing and webhook events are logged below."
            : "No payment gateway is connected. Nothing can be charged yet."
        }
      />

      {typeof params.err === "string" ? (
        <p role="alert" className="rounded-sm border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {params.err}
        </p>
      ) : null}
      {params.ok ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Plan saved.
        </p>
      ) : null}

      <form action={createPlanAction} className="flex flex-wrap items-end gap-2 rounded-md border border-line bg-surface p-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-name" className="text-[13px] text-ink-soft">
            Plan name
          </label>
          <input id="plan-name" name="name" required minLength={2} className="h-9 rounded-sm border border-line px-2 text-sm" />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-description" className="text-[13px] text-ink-soft">
            Description (optional)
          </label>
          <input
            id="plan-description"
            name="description"
            maxLength={200}
            className="h-9 w-64 rounded-sm border border-line px-2 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-price" className="text-[13px] text-ink-soft">
            Price (paise)
          </label>
          <input
            id="plan-price"
            name="pricePaise"
            type="number"
            min={0}
            required
            className="h-9 w-32 rounded-sm border border-line px-2 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-cycle" className="text-[13px] text-ink-soft">
            Billing
          </label>
          <select id="plan-cycle" name="billingCycle" className="h-9 rounded-sm border border-line px-2 text-sm">
            <option value="MONTHLY">Monthly</option>
            <option value="YEARLY">Yearly</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-order" className="text-[13px] text-ink-soft">
            Order
          </label>
          <input id="plan-order" name="sortOrder" type="number" defaultValue={0} className="h-9 w-20 rounded-sm border border-line px-2 text-sm" />
        </div>
        <Button type="submit" size="sm" variant="secondary">
          Add plan
        </Button>
      </form>

      {plans.length === 0 ? (
        <EmptyState title="No plans yet" description="Add one when the pricing decision is made." />
      ) : (
        <div className="overflow-x-auto rounded-md border border-line bg-surface">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-ink-soft">
                <th className={cell}>Plan</th>
                <th className={cell}>Feature</th>
                <th className={cell}>Price</th>
                <th className={cell}>Cycle</th>
                <th className={cell}>Entitlements</th>
                <th className={cell}>Payments</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id} className="border-b border-line-soft last:border-0">
                  <td className={cell}>
                    {plan.name}
                    {plan.description ? <span className="block text-[12px] text-ink-soft">{plan.description}</span> : null}
                  </td>
                  <td className={cell}>Featured listing</td>
                  <td className={cell}>{formatRupees(Math.round(plan.pricePaise / 100))}</td>
                  <td className={cell}>{plan.billingCycle === "YEARLY" ? "Yearly" : "Monthly"}</td>
                  <td className={cell}>{plan._count.entitlements}</td>
                  <td className={cell}>{plan._count.payments}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Recent payments</h2>
        {payments.length === 0 ? (
          <p className="text-sm text-ink-soft">None.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>
                  {payment.user?.name ?? "Unknown"}
                  {payment.plan ? ` · ${payment.plan.name}` : ""}
                  {payment.listing?.title ? ` · ${payment.listing.title}` : ""}
                </span>
                <span className="flex items-center gap-2 text-ink-soft">
                  {formatRupees(Math.round(payment.amountPaise / 100))} · {formatDate(payment.createdAt)}
                  <Badge tone={payment.status === "SUCCESS" ? "success" : payment.status === "FAILED" ? "danger" : "neutral"}>
                    {payment.status === "SUCCESS" ? "Paid" : payment.status === "FAILED" ? "Failed" : payment.status === "REFUNDED" ? "Refunded" : "Pending"}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Active entitlements</h2>
        {entitlements.length === 0 ? (
          <p className="text-sm text-ink-soft">None.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {entitlements.map((item) => (
              <li key={item.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>{item.user?.name ?? "Unknown"}</span>
                <span className="text-ink-soft">{item.plan?.name ?? "No plan"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Pending invoices</h2>
        {invoices.length === 0 ? (
          <p className="text-sm text-ink-soft">None.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>{invoice.user?.name ?? "Unknown"}</span>
                <span className="text-ink-soft">{formatRupees(Math.round(invoice.amountPaise / 100))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Recent refunds</h2>
        {refunds.length === 0 ? (
          <p className="text-sm text-ink-soft">None.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {refunds.map((refund) => (
              <li key={refund.id} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                <span>
                  {refund.payment.user?.name ?? "Unknown"} · {refund.gatewayRefundId}
                  {refund.reason ? ` · ${refund.reason}` : ""}
                </span>
                <span className="flex items-center gap-2 text-ink-soft">
                  {formatRupees(Math.round(refund.amountPaise / 100))} · {formatDate(refund.createdAt)}
                  <Badge tone={refund.status === "PROCESSED" ? "success" : refund.status === "FAILED" ? "danger" : "warn"}>
                    {refund.status === "PROCESSED" ? "Refunded" : refund.status === "FAILED" ? "Failed" : "Started"}
                  </Badge>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg">Recent webhook events</h2>
        {webhookEvents.length === 0 ? (
          <p className="text-sm text-ink-soft">None yet.</p>
        ) : (
          <ul className="divide-y divide-line rounded-md border border-line bg-surface text-sm">
            {webhookEvents.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {event.eventType}
                    {event.orderId ? ` · ${event.orderId}` : ""}
                  </span>
                  <span className="flex items-center gap-2 text-ink-soft">
                    {formatDate(event.receivedAt)}
                    <Badge
                      tone={
                        event.status === "PROCESSED"
                          ? "success"
                          : event.status === "FAILED" || event.status === "INVALID_SIGNATURE"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {event.status}
                    </Badge>
                  </span>
                </div>
                {event.error ? <p className="text-[12px] text-danger">{event.error}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/admin" className="text-sm text-brand hover:underline">
        Back to admin
      </Link>
    </div>
  );
}
