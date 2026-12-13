import type { Metadata } from "next";
import Link from "next/link";
import { getResetUserId } from "@/server/auth/ticket";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  const userId = await getResetUserId();

  return (
    <AuthShell title="Set a new password" intro="Enter the code we sent, then choose a new password. Other browsers are logged out.">
      {userId ? (
        <ResetForm />
      ) : (
        <div className="rounded-[var(--radius-md)] border border-line bg-surface px-4 py-4 text-sm text-ink-soft">
          <p>No reset is in progress for this browser.</p>
          <Link href="/forgot-password" className="mt-2 inline-block font-medium text-brand hover:underline">
            Start again
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
