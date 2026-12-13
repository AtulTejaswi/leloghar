import type { Metadata } from "next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <div className="max-w-[480px] py-4">
      <h1 className="text-2xl">Create your account</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">
        One account works for both looking and listing. You can add listings later.
      </p>
      <SignupForm />
    </div>
  );
}
