"use client";

import { useActionState } from "react";
import { Button, Checkbox, Input } from "@/components/ui";
import { createEnquiryAction, type EnquiryState } from "@/app/actions/enquiries";

const initial: EnquiryState = {};

/**
 * Enquiry form on the property page (LEAD-01).
 * Field names stay the same; the action reads the seeker from the session.
 */
export function EnquiryForm({
  listingId,
  defaultName,
  defaultPhone,
}: {
  listingId: string;
  defaultName: string;
  defaultPhone: string;
}) {
  const [state, action, pending] = useActionState(createEnquiryAction, initial);
  const values = state.values;

  if (state.ok) {
    return (
      <p role="status" className="mt-2 rounded-[var(--radius-sm)] border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
        Enquiry sent. The owner can now call you.
      </p>
    );
  }

  return (
    <form action={action} className="mt-2 flex flex-col gap-3" noValidate>
      <input type="hidden" name="listingId" value={listingId} />

      <Input
        key={`name-${values?.name ?? ""}`}
        label="Your name"
        name="name"
        required
        minLength={2}
        autoComplete="name"
        defaultValue={values?.name ?? defaultName}
        error={state.fieldErrors?.name}
        className="h-11 text-[15px]"
      />

      <Input
        key={`phone-${values?.phone ?? ""}`}
        label="Phone"
        name="phone"
        type="tel"
        inputMode="numeric"
        required
        autoComplete="tel"
        defaultValue={values?.phone ?? defaultPhone}
        placeholder="98765 43210"
        error={state.fieldErrors?.phone}
        className="h-11 text-[15px]"
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="enquiry-message" className="text-sm font-medium text-ink">
          Message
        </label>
        <textarea
          key={`message-${values?.message ?? ""}`}
          id="enquiry-message"
          name="message"
          rows={3}
          required
          minLength={10}
          maxLength={1000}
          defaultValue={values?.message ?? ""}
          aria-invalid={state.fieldErrors?.message ? true : undefined}
          aria-describedby={state.fieldErrors?.message ? "enquiry-message-error" : undefined}
          className={`rounded-[var(--radius-sm)] border bg-surface px-3 py-2 text-[15px] ${
            state.fieldErrors?.message ? "border-danger" : "border-line"
          }`}
          placeholder="I would like to see this flat this week."
        />
        {state.fieldErrors?.message ? (
          <p id="enquiry-message-error" className="text-[13px] text-danger">
            {state.fieldErrors.message}
          </p>
        ) : null}
      </div>

      <Checkbox
        name="consent"
        label="The owner may call me about this home."
        required
        error={state.fieldErrors?.consent}
      />

      {state.error ? (
        <p role="alert" className="rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}

      <Button type="submit" loading={pending} className="h-11 font-semibold">
        {pending ? "Sending…" : "Send enquiry"}
      </Button>
      <p className="text-[12px] text-ink-soft">Five enquiries a day per account. Your number is shown only to this owner.</p>
    </form>
  );
}
