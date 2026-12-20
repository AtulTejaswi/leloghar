"use client";

import { useActionState } from "react";
import { Button, Checkbox, Input, Notice } from "@/components/ui";
import { updateProfileAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function ProfileForm({
  name,
  phone,
  notifyEmail,
  notifySms,
  notifySavedSearches,
  notifyExpiryReminders,
}: {
  name: string;
  phone: string;
  notifyEmail: boolean;
  notifySms: boolean;
  notifySavedSearches: boolean;
  notifyExpiryReminders: boolean;
}) {
  const [state, action, pending] = useActionState(updateProfileAction, initial);
  const v = state.values;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        key={`name-${v?.name ?? name}`}
        label="Name"
        name="name"
        autoComplete="name"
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
        autoComplete="tel"
        defaultValue={v?.phone ?? phone}
        hint="Changing this number means you verify it again."
        error={state.fieldErrors?.phone}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-ink">Send me</legend>
        <Checkbox label="Listing and enquiry emails" name="notifyEmail" defaultChecked={notifyEmail} />
        <Checkbox label="Saved search alerts" name="notifySavedSearches" defaultChecked={notifySavedSearches} />
        <Checkbox label="Listing expiry reminders" name="notifyExpiryReminders" defaultChecked={notifyExpiryReminders} />
        <Checkbox label="SMS alerts" name="notifySms" defaultChecked={notifySms} />
      </fieldset>

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state.notice ? <Notice tone="success">{state.notice}</Notice> : null}

      <div>
        <Button type="submit" loading={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
