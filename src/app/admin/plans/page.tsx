import type { Metadata } from "next";
import { db } from "@/server/db";
import { auth } from "@/server/admin";
import { Plan, Payment, Entitlement, Invoice } from "@prisma/client";

export const metadata = {
  title: "Plans - Leloghar Admin",
};

export default async function PlansPage() {
  const session = await auth();

  if (!session?.user?.id) {
    return null;
  }

  if (session.user.role !== "ADMIN") {
    return null;
  }

  // Get all plans
  const plans = await db.plan.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: {
        select: {
          entitlements: true,
          payments: true,
        },
      },
    },
  });

  // Get recent payments
  const payments = await db.payment.findMany({
    orderBy: { createdAt: "desc" },
    take: 10,
    include: {
      user: {
        select: { name: true, email: true },
      },
      plan: true,
    },
  });

  // Get active entitlements
  const entitlements = await db.entitlement.findMany({
    where: { isActive: true },
    orderBy: { startedAt: "desc" },
    take: 10,
    include: {
      user: {
        select: { name: true, email: true },
      },
      plan: true,
    },
  });

  // Get pending invoices
  const invoices = await db.invoice.findMany({
    where: { status: "PENDING" },
    orderBy: { issuedAt: "desc" },
    take: 10,
    include: {
      user: {
        select: { name: true, email: true },
      },
      plan: true,
    },
  });

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Plan Management</h1>
      
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        {/* Create Plan Form */}
        <div className="bg-surface rounded-xl p-5 border border-line">
          <h2 className="text-xl font-semibold text-ink mb-4">Create New Plan</h2>
          
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Plan Name</label>
              <input 
                type="text" 
                name="planName" 
                className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                placeholder="e.g., Gold Plan" 
                required 
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Price (paise)</label>
              <input 
                type="number" 
                name="pricePaise" 
                className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                placeholder="e.g., 500000 (5000.00 INR)" 
                required 
              />
              <p className="text-xs text-gray-500">Enter amount in paise (1 INR = 100 paise)</p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Billing Cycle</label>
              <select name="billingCycle" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors">
                <option value="MONTHLY">Monthly</option>
                <option value="YEARLY">Yearly</option>
              </select>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Sort Order</label>
              <input 
                type="number" 
                name="sortOrder" 
                className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                placeholder="0 (lower = higher priority)" 
                required 
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-ink mb-2">Active</label>
              <select name="isActive" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors">
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>
            
            <div className="flex gap-3">
              <button type="submit" className="flex-1 bg-brand text-white py-2 rounded-md hover:bg-brand/90 transition-colors">Create Plan</button>
              <button type="button" className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-md hover:bg-gray-300 transition-colors">Cancel</button>
            </div>
          </form>
        </div>
      </div>
      
      {/* Plans Table */}
      <div className="bg-surface rounded-xl overflow-hidden border border-line">
        <div className="px-4 py-3 border-b border-line">
          <h3 className="font-medium text-ink">Existing Plans</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full table-auto">
            <thead>
              <tr className="text-left text-sm text-gray-400 uppercase border-b border-line">
                <th className="font-medium text-ink px-4 py-2">Plan</th>
                <th className="font-medium text-ink px-4 py-2">Price (INR)</th>
                <th className="font-medium text-ink px-4 py-2">Cycle</th>
                <th className="font-medium text-ink px-4 py-2">Entitlements</th>
                <th className="font-medium text-ink px-4 py-2">Payments</th>
                <th className="font-medium text-ink px-4 py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id} className="text-sm text-gray-800 border-b border-gray-100">
                  <td className="font-medium px-4 py-2">{plan.name}</td>
                  <td className="px-4 py-2">{plan.pricePaise / 100}₹</td>
                  <td className="px-4 py-2">{plan.billingCycle}</td>
                  <td className="px-4 py-2">{plan._count.entitlements}</td>
                  <td className="px-4 py-2">{plan._count.payments}</td>
                  <td className="px-4 py-2">
                    <button className="text-brand underline">Edit</button>
                    <button className="text-red-500 text-xs underline">Delete</button>
                  </td>
                </tr>
              ))}
              {plans.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-2 text-center text-gray-400">No plans found</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Recent Payments */}
      <div className="mt-6 bg-surface rounded-xl overflow-hidden border border-line">
        <div className="px-4 py-3 border-b border-line">
          <h3 className="font-medium text-ink">Recent Payments</h3>
        </div>
        <div className="p-4">
          {payments.length === 0 && (
            <p className="text-gray-400">No payments found</p>
          )}
          <ul className="space-y-2">
            {payments.map((payment) => (
              <li key={payment.id} className="flex items-center justify-between py-2 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{payment.user?.name || 'Unknown'}</span>
                  <span className="text-xs text-gray-400">{payment.plan?.name || 'No plan'}</span>
                </div>
                <span className="text-brand font-medium">{payment.amountPaise / 100}₹</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      
      {/* Active Entitlements */}
      <div className="mt-6 bg-surface rounded-xl overflow-hidden border border-line">
        <div className="px-4 py-3 border-b border-line">
          <h3 className="font-medium text-ink">Active Entitlements</h3>
        </div>
        <div className="p-4">
          {entitlements.length === 0 && (
            <p className="text-gray-400">No active entitlements</p>
          )}
          <ul className="space-y-2">
            {entitlements.map((ent) => (
              <li key={ent.id} className="flex items-center justify-between py-2 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{ent.user?.name || 'Unknown'}</span>
                  <span className="text-xs text-gray-400">{ent.plan?.name || 'No plan'}</span>
                </div>
                <span className="text-green-500 font-medium">Active</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      
      {/* Pending Invoices */}
      <div className="mt-6 bg-surface rounded-xl overflow-hidden border border-line">
        <div className="px-4 py-3 border-b border-line">
          <h3 className="font-medium text-ink">Pending Invoices</h3>
        </div>
        <div className="p-4">
          {invoices.length === 0 && (
            <p className="text-gray-400">No pending invoices</p>
          )}
          <ul className="space-y-2">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="flex items-center justify-between py-2 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <span className="font-medium">{invoice.user?.name || 'Unknown'}</span>
                  <span className="text-xs text-gray-400">{invoice.plan?.name || 'No plan'}</span>
                </div>
                <span className="text-brand font-medium">{invoice.amountPaise / 100}₹</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}