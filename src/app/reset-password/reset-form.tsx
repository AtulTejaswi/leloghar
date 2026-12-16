"use client";

import { useActionState } from "react";
import { Button, Notice, OtpInput, PasswordInput } from "@/components/ui";
import { resetPasswordAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <OtpInput
        label="6-digit code"
        name="code"
        defaultValue={state.values?.code ?? ""}
        hint="The code works once and expires in 10 minutes."
        error={state.fieldErrors?.code}
      />
      <PasswordInput
        label="New password"
        name="password"
        autoComplete="new-password"
        minLength={8}
        required
        showStrength
        hint="At least 8 characters."
        error={state.fieldErrors?.password}
      />
      <PasswordInput
        label="Repeat new password"
        name="confirm"
        autoComplete="new-password"
        required
        error={state.fieldErrors?.confirm}
      />

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}

      <Button type="submit" loading={pending}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}
