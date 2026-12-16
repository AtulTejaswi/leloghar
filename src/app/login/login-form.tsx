"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Button, Input, Notice, PasswordInput } from "@/components/ui";
import { loginAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, initial);
  const identifier = state.values?.identifier;

  return (
    <form action={action} className="flex w-full flex-col gap-4" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      <Input
        key={`identifier-${identifier ?? ""}`}
        label="Email or mobile number"
        name="identifier"
        autoComplete="username"
        required
        defaultValue={identifier ?? ""}
        error={state.fieldErrors?.identifier}
      />

      <PasswordInput
        label="Password"
        name="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}

      <Button type="submit" loading={pending}>
        {pending ? "Logging in…" : "Log in"}
      </Button>

      <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-soft">
        <Link href="/forgot-password" className="text-brand hover:underline">
          Forgot password?
        </Link>
        <Link href="/signup" className="text-brand hover:underline">
          Create an account
        </Link>
      </div>
    </form>
  );
}
