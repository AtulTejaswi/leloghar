import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/server/admin/require";
import { db } from "@/server/db";
import { Button, EmptyState, PageHeader } from "@/components/ui";
import { formatDate, formatRupees } from "@/lib/format";
import { createPlanAction } from "@/app/admin/actions/plans";
import { isPaymentsEnabled } from "@/lib/payments";

export const metadata: Metadata = { title: "Plans" };

const cell = "px-3 py-2";

/** Paid plans are records only until a gateway exists (Phase 7). */
export default async function PlansPage({ searchParams }: PageProps<"/admin/plans">) {
  await requireAdmin();
  const params = await searchParams;

  const [plans, payments, entitlements, invoices] = await Promise.all([
    db.plan.findMany({
      orderBy: { sortOrder: "asc" },
      include: { _count: { select: { entitlements: true, payments: true } } },
    }),
    db.payment.findMany({ orderBy: { createdAt: "desc" }, take: 10, include: { user: { select: { name: true } } } }),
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
  ]);

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <PageHeader
        bordered={false}
        title="Plans"
        description={
          isPaymentsEnabled()
            ? "Razorpay is connected. New orders are created through the payments API."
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
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-[13px] text-ink-soft">
                <th className={cell}>Plan</th>
                <th className={cell}>Price</th>
                <th className={cell}>Cycle</th>
                <th className={cell}>Entitlements</th>
                <th className={cell}>Payments</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id} className="border-b border-line-soft last:border-0">
                  <td className={cell}>{plan.name}</td>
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
                <span>{payment.user?.name ?? "Unknown"}</span>
                <span className="text-ink-soft">
                  {formatRupees(Math.round(payment.amountPaise / 100))} · {payment.status} · {formatDate(payment.createdAt)}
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

      <Link href="/admin" className="text-sm text-brand hover:underline">
        Back to admin
      </Link>
    </div>
  );
}
