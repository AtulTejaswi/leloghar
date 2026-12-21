"use client";

import { useActionState } from "react";
import { Button, Input, Notice, Textarea } from "@/components/ui";
import { applyAgentAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

export function AgentForm({ disabled }: { disabled: boolean }) {
  const [state, action, pending] = useActionState(applyAgentAction, initial);
  const v = state.values;

  if (disabled) {
    return (
      <Notice tone="neutral">
        Your application is with the team. You get an email when it is reviewed.
      </Notice>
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
      <Input
        key={`rera-${v?.reraNumber ?? ""}`}
        label="RERA registration number (optional)"
        name="reraNumber"
        maxLength={30}
        placeholder="e.g. A52100001234"
        defaultValue={v?.reraNumber ?? ""}
        hint="Shown as supplied after approval. Leloghar does not verify RERA registration."
        error={state.fieldErrors?.reraNumber}
      />
      <Textarea
        key={`note-${v?.contactNote ?? ""}`}
        label="Anything we should know? (optional)"
        name="contactNote"
        rows={3}
        maxLength={500}
        defaultValue={v?.contactNote ?? ""}
        hint="Areas you work in, years in business."
        error={state.fieldErrors?.contactNote}
      />

      {state.error ? <Notice tone="danger">{state.error}</Notice> : null}
      {state.notice ? <Notice tone="success">{state.notice}</Notice> : null}

      <div>
        <Button type="submit" loading={pending}>
          {pending ? "Sending…" : "Send application"}
        </Button>
      </div>
    </form>
  );
}
