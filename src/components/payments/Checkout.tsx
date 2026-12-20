"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge, Button, Card, Notice, Select } from "@/components/ui";
import { formatRupees } from "@/lib/format";

export type CheckoutPlan = {
  id: string;
  name: string;
  description: string | null;
  pricePaise: number;
  billingCycle: "MONTHLY" | "YEARLY";
};

export type CheckoutListing = { id: string; title: string };

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function Checkout({
  plans,
  listings,
  initialListingId,
  enabled,
  userName,
  userEmail,
}: {
  plans: CheckoutPlan[];
  listings: CheckoutListing[];
  initialListingId?: string;
  enabled: boolean;
  userName: string;
  userEmail: string;
}) {
  const router = useRouter();
  const [listingId, setListingId] = useState(() => {
    if (initialListingId && listings.some((listing) => listing.id === initialListingId)) {
      return initialListingId;
    }
    return listings[0]?.id ?? "";
  });
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "danger" | "success" | "info"; text: string } | null>(null);

  async function confirmPayment(paymentId: string) {
    setMessage({ tone: "info", text: "Payment received. Confirming it with Razorpay…" });
    for (let attempt = 0; attempt < 12; attempt += 1) {
      await wait(1500);
      try {
        const res = await fetch(`/api/payments/${encodeURIComponent(paymentId)}`, { cache: "no-store" });
        const body = (await res.json()) as {
          success?: boolean;
          payment?: { status?: string; errorMessage?: string | null };
        };
        if (res.ok && body.success) {
          if (body.payment?.status === "SUCCESS") {
            setMessage({ tone: "success", text: "Payment confirmed. The listing is now Sponsored." });
            setBusyPlanId(null);
            router.refresh();
            return;
          }
          if (body.payment?.status === "FAILED") {
            setMessage({
              tone: "danger",
              text: body.payment.errorMessage ?? "The payment failed. You can try again.",
            });
            setBusyPlanId(null);
            router.refresh();
            return;
          }
        }
      } catch {
        // Keep polling. A short network error does not mean the payment failed.
      }
    }
    setMessage({
      tone: "info",
      text: "Payment received. Confirmation is taking longer than usual. Check Payments and invoices in a minute.",
    });
    setBusyPlanId(null);
    router.refresh();
  }

  async function startCheckout(plan: CheckoutPlan) {
    if (!listingId) {
      setMessage({ tone: "danger", text: "Choose a listing first." });
      return;
    }
    setMessage(null);
    setBusyPlanId(plan.id);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id, listingId }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        paymentId?: string;
        orderId?: string;
        amount?: number;
        currency?: string;
        keyId?: string;
      };
      if (!res.ok || !data.success || !data.paymentId || !data.orderId || !data.keyId) {
        setMessage({ tone: "danger", text: data.error ?? "Could not start the payment. Try again." });
        setBusyPlanId(null);
        return;
      }

      const ready = await loadRazorpay();
      if (!ready || !window.Razorpay) {
        setMessage({
          tone: "danger",
          text: "Checkout could not open. The payment is pending. Check Payments and invoices before you try again.",
        });
        setBusyPlanId(null);
        return;
      }

      const listingTitle = listings.find((listing) => listing.id === listingId)?.title || "your listing";
      const paymentId = data.paymentId;
      const checkout = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: data.currency,
        name: "Leloghar",
        description: `${plan.name} — ${listingTitle}`,
        order_id: data.orderId,
        prefill: { name: userName, email: userEmail },
        notes: { listingId, planId: plan.id },
        handler: () => {
          void confirmPayment(paymentId);
        },
        modal: {
          ondismiss: () => {
            setBusyPlanId(null);
            setMessage({
              tone: "info",
              text: "Checkout closed before payment. If money left your account, check Payments and invoices.",
            });
          },
        },
      });
      checkout.open();
    } catch {
      setMessage({ tone: "danger", text: "Could not start the payment. Try again." });
      setBusyPlanId(null);
    }
  }

  const cycleLabel = (plan: CheckoutPlan) => (plan.billingCycle === "YEARLY" ? "year" : "month");

  return (
    <div className="flex flex-col gap-4">
      <Select
        label="Choose a published listing"
        name="listingId"
        value={listingId}
        onChange={(event) => setListingId(event.target.value)}
        options={listings.map((listing) => ({ value: listing.id, label: listing.title || "Untitled listing" }))}
        hint="Only live listings can be featured. You pay for one listing at a time."
        disabled={busyPlanId !== null}
      />

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {plans.map((plan) => (
          <li key={plan.id}>
            <Card className="flex h-full flex-col gap-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="text-lg font-medium text-ink">{plan.name}</h2>
                <Badge preset="sponsored" />
              </div>
              <p className="num font-display text-3xl leading-tight text-accent-dark">
                {formatRupees(Math.round(plan.pricePaise / 100))}
                <span className="font-sans text-sm text-ink-soft"> / {cycleLabel(plan)}</span>
              </p>
              {plan.description ? <p className="text-sm text-ink-soft">{plan.description}</p> : null}
              <p className="text-[13px] text-ink-soft">
                Top placement in search results and a Sponsored badge on the card and listing page for one{" "}
                {cycleLabel(plan)}.
              </p>
              <div className="mt-auto pt-1">
                <Button
                  type="button"
                  onClick={() => void startCheckout(plan)}
                  loading={busyPlanId === plan.id}
                  disabled={!enabled || busyPlanId !== null || !listingId}
                >
                  {busyPlanId === plan.id
                    ? "Opening checkout…"
                    : `Pay ${formatRupees(Math.round(plan.pricePaise / 100))}`}
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
