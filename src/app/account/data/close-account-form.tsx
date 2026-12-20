"use client";

import { useActionState } from "react";
import { Button, Checkbox, Notice, PasswordInput } from "@/components/ui";
import { closeAccountAction, type CloseAccountState } from "@/app/actions/account";

const initial: CloseAccountState = {};

export function CloseAccountForm() {
  const [state, action, pending] = useActionState(closeAccountAction, initial);

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <PasswordInput
        label="Your password"
        name="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <Checkbox
        label="I understand that closing my account cannot be undone."
        name="confirm"
        error={state.fieldErrors?.confirm}
      />
      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      <div>
        <Button type="submit" variant="danger" loading={pending}>
          {pending ? "Closing account…" : "Close my account"}
        </Button>
      </div>
    </form>
  );
}
