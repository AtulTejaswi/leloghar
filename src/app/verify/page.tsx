import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { resendOtpAction } from "@/app/actions/auth";
import { Button, PageHeader } from "@/components/ui";
import { VerifyForm } from "./verify-form";

export const metadata: Metadata = { title: "Verify your account" };

function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  return `${name.slice(0, 2)}${"•".repeat(Math.max(2, name.length - 2))}@${domain}`;
}

function maskPhone(phone: string): string {
  return `••••••${phone.slice(-4)}`;
}

export default async function VerifyPage({ searchParams }: PageProps<"/verify">) {
  const user = await requireUser();
  const params = await searchParams;

  const isEmail = Boolean(user.email);
  const destination = isEmail ? maskEmail(user.email as string) : maskPhone(user.phone as string);
  const verified = isEmail ? user.emailVerifiedAt : user.phoneVerifiedAt;

  if (verified) {
    return (
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-3 py-8">
        <PageHeader bordered={false} title="Your account is verified" description="Nothing else to do here." />
        <Link href="/account/profile" className="text-sm font-medium text-brand hover:underline">
          Go to your profile
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col gap-3 py-6">
      <PageHeader
        bordered={false}
        title={`Check your ${isEmail ? "email" : "phone"}`}
        description={`We sent a 6-digit code to ${destination}.`}
      />

      {params.resent ? (
        <p role="status" className="rounded-[var(--radius-sm)] border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          A new code is on its way.
        </p>
      ) : null}

      {params.phoneChanged ? (
        <p className="rounded-[var(--radius-sm)] border border-accent-border bg-accent-soft px-3 py-2 text-sm text-accent-dark">
          You changed your number. Verify it to receive enquiries.
        </p>
      ) : null}

      <div className="mt-2">
        <VerifyForm />
      </div>

      <div className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">
        <p>No code yet? Check spam, or send a new one.</p>
        <form action={resendOtpAction} className="mt-2">
          <Button type="submit" variant="secondary" size="sm">
            Send a new code
          </Button>
        </form>
        <p className="mt-3 text-[13px]">
          In development the code is printed in the terminal that runs <code>npm run dev</code>.
        </p>
      </div>
    </div>
  );
}
