"use client";

import { useActionState } from "react";
import { Button, Input, Notice } from "@/components/ui";
import { requestPasswordResetAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordResetAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        key={`identifier-${state.values?.identifier ?? ""}`}
        label="Email or mobile number"
        name="identifier"
        autoComplete="username"
        required
        defaultValue={state.values?.identifier ?? ""}
        hint="We send a 6-digit code to the email or number on your account."
        error={state.fieldErrors?.identifier}
      />

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}

      <Button type="submit" loading={pending}>
        {pending ? "Sending…" : "Send code"}
      </Button>
    </form>
  );
}
