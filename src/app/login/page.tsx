import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  // Already logged in: no reason to show the form again.
  const user = await getCurrentUser();
  if (user) redirect("/account/profile");

  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;

  return (
    <div className="max-w-[480px] py-4">
      <h1 className="text-2xl">Log in</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">Use the email or mobile number you signed up with.</p>
      <LoginForm next={next} />
    </div>
  );
}
