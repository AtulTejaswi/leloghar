"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button, Checkbox, Input, Notice, PasswordInput, SegmentedControl } from "@/components/ui";
import { signupAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function SignupForm() {
  const [state, action, pending] = useActionState(signupAction, initial);
  const v = state.values;
  const [channel, setChannel] = useState<"EMAIL" | "PHONE">(
    v?.channel === "PHONE" ? "PHONE" : "EMAIL",
  );
  const accountType = v?.accountType === "OWNER" ? "OWNER" : "SEEKER";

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

      <div className="flex flex-col gap-1.5">
        <SegmentedControl
          key={`account-${accountType}`}
          name="accountType"
          label="I am"
          showLabel
          defaultValue={accountType}
          options={[
            { value: "SEEKER", label: "I'm looking" },
            { value: "OWNER", label: "I'm posting" },
          ]}
        />
        <p className="text-[13px] text-ink-soft">
          {accountType === "OWNER"
            ? "You can post a property once your account is verified."
            : "Save homes and send enquiries. You can switch to posting later."}
        </p>
        {state.fieldErrors?.accountType ? (
          <p className="text-[13px] text-danger">{state.fieldErrors.accountType}</p>
        ) : null}
      </div>

      <SegmentedControl
        name="channel"
        label="Sign up with"
        showLabel
        value={channel}
        onValueChange={(value) => setChannel(value === "PHONE" ? "PHONE" : "EMAIL")}
        options={[
          { value: "EMAIL", label: "Email" },
          { value: "PHONE", label: "Mobile number" },
        ]}
      />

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

      <PasswordInput
        label="Password"
        name="password"
        autoComplete="new-password"
        minLength={8}
        required
        showStrength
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

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}

      <Button type="submit" loading={pending}>
        {pending ? "Creating account…" : "Continue"}
      </Button>

      <p className="text-sm text-ink-soft">
        Work as an agent?{" "}
        <Link href="/apply-agent" className="font-medium text-brand hover:underline">
          Apply as agent
        </Link>
      </p>
    </form>
  );
}
