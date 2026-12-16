"use client";

import { useState } from "react";
import type { InputHTMLAttributes } from "react";

export type NumberInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Shown before the number, e.g. "₹". */
  prefix?: string;
  /** Show the Indian-grouped amount under the field while typing. */
  preview?: boolean;
  size?: "sm" | "md";
};

function grouped(value: string): string | null {
  const digits = value.replace(/[^\d]/g, "");
  if (!digits) return null;
  const number = Number(digits);
  if (!Number.isFinite(number)) return null;
  return `₹${number.toLocaleString("en-IN")}`;
}

/** Number field with a prefix and a grouped preview. The submitted value stays a plain number. */
export function NumberInput({
  label,
  hint,
  error,
  prefix,
  preview = true,
  size = "md",
  id,
  className = "",
  onChange,
  ...props
}: NumberInputProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");
  const [value, setValue] = useState(String(props.defaultValue ?? props.value ?? ""));
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;
  const shown = preview ? grouped(value) : null;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-small font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        {prefix ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft">{prefix}</span>
        ) : null}
        <input
          id={fieldId}
          type="number"
          inputMode="numeric"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full rounded-[var(--radius-sm)] border bg-surface text-[15px] text-ink transition-colors duration-[var(--duration-fast)] placeholder:text-ink-faint focus:border-brand ${
            size === "sm" ? "h-9 px-2.5 text-small" : "h-11 px-3"
          } ${prefix ? "pl-8" : ""} ${error ? "border-danger" : "border-line"} ${className}`}
          onChange={(event) => {
            setValue(event.target.value);
            onChange?.(event);
          }}
          {...props}
        />
      </div>
      {shown && !error ? <p className="num text-[13px] text-ink-soft">{shown}</p> : null}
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
    </div>
  );
}
