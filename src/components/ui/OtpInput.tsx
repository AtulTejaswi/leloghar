"use client";

import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";

export type OtpInputProps = {
  name: string;
  label: string;
  length?: number;
  hint?: string;
  error?: string;
  defaultValue?: string;
};

/**
 * One-time code entry: separate digit boxes with auto-advance, backspace,
 * arrow keys and paste. The joined value is sent under `name`.
 */
export function OtpInput({ name, label, length = 6, hint, error, defaultValue = "" }: OtpInputProps) {
  const [digits, setDigits] = useState<string[]>(() =>
    Array.from({ length }, (_, index) => defaultValue.replace(/\D/g, "")[index] ?? ""),
  );
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const fieldId = `${name}-otp`;
  const descriptionId = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  function focusBox(index: number) {
    boxes.current[Math.max(0, Math.min(length - 1, index))]?.focus();
  }

  function place(start: number, raw: string) {
    const incoming = raw.replace(/\D/g, "").slice(0, length);
    if (!incoming) return;
    setDigits((current) => {
      const next = [...current];
      for (let offset = 0; offset < incoming.length && start + offset < length; offset += 1) {
        next[start + offset] = incoming[offset];
      }
      focusBox(start + incoming.length);
      return next;
    });
  }

  function onPaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text");
    if (!/\d/.test(pasted)) return;
    event.preventDefault();
    // A pasted code always fills from the first box.
    place(0, pasted);
  }

  function onKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        event.preventDefault();
        setDigits((current) => current.map((digit, at) => (at === index ? "" : digit)));
      } else if (index > 0) {
        event.preventDefault();
        setDigits((current) => current.map((digit, at) => (at === index - 1 ? "" : digit)));
        focusBox(index - 1);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusBox(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-small font-medium text-ink">{label}</legend>
      <input type="hidden" name={name} value={digits.join("")} />
      <div className="flex gap-2">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              boxes.current[index] = node;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={digit}
            aria-label={`Digit ${index + 1} of ${length}`}
            aria-invalid={error ? true : undefined}
            aria-describedby={descriptionId}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            onChange={(event) => {
              const raw = event.target.value.replace(/\D/g, "");
              if (!raw) {
                setDigits((current) => current.map((value, at) => (at === index ? "" : value)));
                return;
              }
              place(index, raw);
            }}
            onKeyDown={(event) => onKeyDown(index, event)}
            onPaste={onPaste}
            onFocus={(event) => event.target.select()}
            className={`h-12 w-11 rounded-[var(--radius-sm)] border bg-surface text-center text-xl font-semibold text-ink transition-colors duration-[var(--duration-fast)] focus:border-brand ${
              error ? "border-danger" : "border-line"
            }`}
          />
        ))}
      </div>
      {hint && !error ? (
        <p id={`${fieldId}-hint`} className="text-[13px] text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${fieldId}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
