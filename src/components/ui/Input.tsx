import type { InputHTMLAttributes, ReactNode } from "react";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Rendered inside the label row, e.g. a "Show" button. */
  trailing?: ReactNode;
  /** Optional icon shown inside the field on the left. */
  leading?: ReactNode;
  size?: "sm" | "md";
};

/** Every field has a visible label. Errors sit next to the field, in plain words. */
export function Input({
  label,
  hint,
  error,
  trailing,
  leading,
  size = "md",
  id,
  className = "",
  ...props
}: InputProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={fieldId} className="text-small font-medium text-ink">
          {label}
        </label>
        {trailing}
      </div>
      <div className="relative">
        {leading ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint">{leading}</span>
        ) : null}
        <input
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full rounded-[var(--radius-sm)] border bg-surface text-[15px] text-ink transition-colors duration-[var(--duration-fast)] placeholder:text-ink-faint focus:border-brand ${
            size === "sm" ? "h-9 px-2.5 text-small" : "h-11 px-3"
          } ${leading ? "pl-9" : ""} ${error ? "border-danger" : "border-line"} ${className}`}
          {...props}
        />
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
    </div>
  );
}
