import type { Metadata } from "next";
import Link from "next/link";
import { getResetUserId } from "@/server/auth/ticket";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage() {
  const userId = await getResetUserId();

  return (
    <div className="max-w-[480px] py-4">
      <h1 className="text-2xl">Set a new password</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">
        Enter the code we sent, then choose a new password. All other browsers are logged out.
      </p>

      {userId ? (
        <ResetForm />
      ) : (
        <div className="rounded-sm border border-line bg-surface px-3 py-3 text-sm text-ink-soft">
          <p>No reset is in progress for this browser.</p>
          <Link href="/forgot-password" className="mt-2 inline-block font-medium text-brand hover:underline">
            Start again
          </Link>
        </div>
      )}
    </div>
  );
}
