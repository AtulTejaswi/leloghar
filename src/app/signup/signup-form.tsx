"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button, Checkbox, Input } from "@/components/ui";
import { signupAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initial);
  const [channel, setChannel] = useState<"EMAIL" | "PHONE">("EMAIL");
  // React clears an uncontrolled form after a server action. These values put
  // back what the user typed when validation failed (SRS 6.4).
  const v = state.values;

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        key={`name-${v?.name ?? ""}`}
        label="Your name"
        name="name"
        autoComplete="name"
        required
        maxLength={80}
        defaultValue={v?.name ?? ""}
        error={state.fieldErrors?.name}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium text-ink">I am</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="accountType"
              value="SEEKER"
              defaultChecked={(v?.accountType ?? "SEEKER") === "SEEKER"}
              className="accent-brand"
            />
            Looking to buy or rent
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="accountType"
              value="OWNER"
              defaultChecked={v?.accountType === "OWNER"}
              className="accent-brand"
            />
            Selling or renting out
          </label>
        </div>
        {state.fieldErrors?.accountType ? (
          <p className="text-[13px] text-danger">{state.fieldErrors.accountType}</p>
        ) : null}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium text-ink">Sign up with</legend>
        <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="channel"
              value="EMAIL"
              checked={channel === "EMAIL"}
              onChange={() => setChannel("EMAIL")}
              className="accent-brand"
            />
            Email
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="channel"
              value="PHONE"
              checked={channel === "PHONE"}
              onChange={() => setChannel("PHONE")}
              className="accent-brand"
            />
            Mobile number
          </label>
        </div>
      </fieldset>

      {channel === "EMAIL" ? (
        <Input
          key={`email-${v?.email ?? ""}`}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          defaultValue={v?.email ?? ""}
          error={state.fieldErrors?.email}
        />
      ) : (
        <Input
          key={`phone-${v?.phone ?? ""}`}
          label="Mobile number"
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="98765 43210"
          defaultValue={v?.phone ?? ""}
          hint="We send a 6-digit code to this number."
          error={state.fieldErrors?.phone}
        />
      )}

      <Input
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        required
        hint="At least 8 characters."
        error={state.fieldErrors?.password}
      />

      <Checkbox
        label="I agree to the terms of use and the privacy notice."
        name="acceptTerms"
        error={state.fieldErrors?.acceptTerms}
      />
      <p className="-mt-1 text-[13px] text-ink-soft">
        Read the{" "}
        <Link href="/terms" className="text-brand hover:underline" target="_blank">
          terms of use
        </Link>{" "}
        and the{" "}
        <Link href="/privacy" className="text-brand hover:underline" target="_blank">
          privacy notice
        </Link>
        .
      </p>

      {state.error ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" disabled={pending}>
        {pending ? "Creating account…" : "Continue"}
      </Button>

      <p className="text-sm text-ink-soft">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-brand hover:underline">
          Log in
        </Link>
      </p>
      <p className="text-sm text-ink-soft">
        Work as an agent?{" "}
        <Link href="/apply-agent" className="font-medium text-brand hover:underline">
          Apply as agent
        </Link>
      </p>
    </form>
  );
}
