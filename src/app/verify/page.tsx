import type { Metadata } from "next";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { AuthShell } from "@/components/auth/AuthShell";
import { ButtonLink, Notice } from "@/components/ui";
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
      <AuthShell title="Your account is verified" intro="Nothing else to do here.">
        <ButtonLink href="/account/profile" variant="secondary" className="self-start">
          Go to your profile
        </ButtonLink>
      </AuthShell>
    );
  }

  const code = await db.otpCode.findFirst({
    where: { userId: user.id, purpose: "SIGNUP", consumedAt: null },
    orderBy: { createdAt: "desc" },
    select: { expiresAt: true },
  });

  return (
    <AuthShell
      title={`Check your ${isEmail ? "email" : "phone"}`}
      intro={`We sent a 6-digit code to ${destination}.`}
    >
      <div className="flex flex-col gap-3">
        {params.resent ? <Notice tone="success">A new code is on its way.</Notice> : null}

        {params.resend === "limit" ? (
          <Notice tone="warn">
            You have sent 3 codes in the last hour. Try again later.
          </Notice>
        ) : null}

        {params.resend === "failed" ? (
          <Notice tone="danger">We could not send the code. Try again in a moment.</Notice>
        ) : null}

        {params.phoneChanged ? (
          <Notice tone="info">You changed your number. Verify it to receive enquiries.</Notice>
        ) : null}

        <VerifyForm expiresAt={code?.expiresAt.toISOString()} />
      </div>
    </AuthShell>
  );
}
