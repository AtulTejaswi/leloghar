"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button, Notice, OtpInput } from "@/components/ui";
import { resendOtpAction, verifyOtpAction, type FormState } from "@/app/actions/auth";

const initial: FormState = {};

function ResendButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="secondary" size="sm" loading={pending}>
      {pending ? "Sending…" : "Send again"}
    </Button>
  );
}

function formatRemaining(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function ExpiryCountdown({ expiresAt }: { expiresAt?: string }) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (!expiresAt) return;
    const target = new Date(expiresAt).getTime();
    const tick = () => setRemaining(Math.max(0, Math.round((target - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  if (!expiresAt) return null;
  if (remaining === null) {
    return <p className="text-[13px] text-ink-soft">The code expires 10 minutes after it was sent.</p>;
  }
  if (remaining === 0) {
    return <p className="text-[13px] text-ink-soft">This code has expired. Send a new one.</p>;
  }
  return (
    <p className="num text-[13px] text-ink-soft" aria-live="off">
      Code expires in {formatRemaining(remaining)}.
    </p>
  );
}

export function VerifyForm({ expiresAt }: { expiresAt?: string }) {
  const [state, action, pending] = useActionState(verifyOtpAction, initial);

  return (
    <div className="flex flex-col gap-5">
      <form action={action} className="flex flex-col gap-4" noValidate>
        <OtpInput
          label="6-digit code"
          name="code"
          hint="The code works once and expires in 10 minutes."
          error={state.fieldErrors?.code}
        />

        {state.error ? <Notice tone="danger">{state.error}</Notice> : null}

        <Button type="submit" loading={pending}>
          {pending ? "Checking…" : "Verify"}
        </Button>
      </form>

      <div className="border-t border-line pt-4">
        <ExpiryCountdown expiresAt={expiresAt} />
        <form action={resendOtpAction} className="mt-3 flex flex-wrap items-center gap-3">
          <ResendButton />
          <p className="text-[13px] text-ink-soft">You can send up to 3 codes per hour.</p>
        </form>
        <p className="mt-3 text-[13px] text-ink-soft">
          No code yet? Check spam, or send a new one. In development the code is printed in the terminal that runs{" "}
          <code>npm run dev</code>.
        </p>
      </div>
    </div>
  );
}
