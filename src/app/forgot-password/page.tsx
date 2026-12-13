import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <div className="max-w-[480px] py-4">
      <h1 className="text-2xl">Forgot password</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">
        Enter your email or mobile number. If we have it, we send a code.
      </p>
      <ForgotForm />
    </div>
  );
}
