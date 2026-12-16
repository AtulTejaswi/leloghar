"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { verifyOtpAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function VerifyForm() {
  const [state, action, pending] = useActionState(verifyOtpAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        label="6-digit code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        required
        hint="The code works once and expires in 10 minutes."
        error={state.fieldErrors?.code}
      />

      {state.error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Checking…" : "Verify"}
      </Button>
    </form>
  );
}
