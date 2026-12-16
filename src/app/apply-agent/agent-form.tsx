"use client";

import { useActionState } from "react";
import { Button, Input } from "@/components/ui";
import { applyAgentAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function AgentForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(applyAgentAction, initial);
  const v = state.values;

  if (disabled) {
    return (
      <p className="rounded-sm border border-line bg-surface px-3 py-3 text-sm text-ink-soft">
        Your application is with the team. You get an email when it is reviewed.
      </p>
    );
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Input
        key={`agency-${v?.agencyName ?? ""}`}
        label="Agency name"
        name="agencyName"
        required
        maxLength={120}
        defaultValue={v?.agencyName ?? ""}
        hint="This name appears on your listings."
        error={state.fieldErrors?.agencyName}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="contactNote" className="text-sm font-medium text-ink">
          Anything we should know? (optional)
        </label>
        <textarea
          id="contactNote"
          name="contactNote"
          rows={3}
          maxLength={500}
          defaultValue={v?.contactNote ?? ""}
          className="w-full rounded-sm border border-line bg-surface px-3 py-2 text-[15px]"
          placeholder="RERA number, areas you work in, years in business."
        />
        {state.fieldErrors?.contactNote ? (
          <p className="text-[13px] text-danger">{state.fieldErrors.contactNote}</p>
        ) : null}
      </div>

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
          {pending ? "Sending…" : "Send application"}
        </Button>
      </div>
    </form>
  );
}
