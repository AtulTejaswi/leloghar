"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button, Input } from "@/components/ui";
import { loginAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, initial);
  const [showPassword, setShowPassword] = useState(false);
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

      <Input
        label="Password"
        name="password"
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
        trailing={
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="text-[13px] text-ink-soft hover:text-brand"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        }
      />

      {state.error ? (
        <p role="alert" className="rounded-[var(--radius-sm)] border border-danger-border bg-[#fbe9e7] px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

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
