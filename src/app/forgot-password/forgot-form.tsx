"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { requestPasswordResetAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        label="Email or mobile number"
        name="identifier"
        autoComplete="username"
        required
        hint="We send a 6-digit code to the email or number on your account."
        error={state.fieldErrors?.identifier}
      />

      {state.error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Sending…" : "Send code"}
      </Button>
    </form>
  );
}
