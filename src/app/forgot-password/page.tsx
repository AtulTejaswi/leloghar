import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot password"
      intro="Enter your email or mobile number. If we have it, we send a code."
      footer={
        <p className="text-sm text-ink-soft">
          Remembered it?{" "}
          <Link href="/login" className="font-medium text-brand hover:underline">
            Log in
          </Link>
        </p>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}
