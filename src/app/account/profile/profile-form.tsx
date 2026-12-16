"use client";

import { useActionState } from "react";
import { Button, Checkbox, Input } from "@/components/ui";
import { updateProfileAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function ProfileForm({
  name,
  phone,
  notifyEmail,
  notifySms,
}: {
  name: string;
  phone: string;
  notifyEmail: boolean;
  notifySms: boolean;
}) {
  const [state, action, pending] = useActionState(updateProfileAction, initial);
  const v = state.values;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        key={`name-${v?.name ?? name}`}
        label="Name"
        name="name"
        defaultValue={v?.name ?? name}
        maxLength={80}
        required
        error={state.fieldErrors?.name}
      />
      <Input
        key={`phone-${v?.phone ?? phone}`}
        label="Mobile number"
        name="phone"
        type="tel"
        inputMode="numeric"
        defaultValue={v?.phone ?? phone}
        hint="Changing this number means you verify it again."
        error={state.fieldErrors?.phone}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-ink">Send me</legend>
        <Checkbox label="Listing and enquiry emails" name="notifyEmail" defaultChecked={notifyEmail} />
        <Checkbox label="SMS alerts" name="notifySms" defaultChecked={notifySms} />
      </fieldset>

      {state.error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.notice ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          {state.notice}
        </p>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
