import type { ReactNode, SelectHTMLAttributes } from "react";

export type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> & {
  label: string;
  hint?: string;
  error?: string;
  options: { value: string; label: string }[];
  placeholder?: string;
  /** Optional icon shown inside the field on the left. */
  leading?: ReactNode;
  /** Keep the label for screen readers only, for compact chip rows. */
  labelHidden?: boolean;
  size?: "sm" | "md";
};

export function Select({
  label,
  hint,
  error,
  options,
  placeholder,
  leading,
  labelHidden = false,
  size = "md",
  id,
  className = "",
  ...props
}: SelectProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className={labelHidden ? "sr-only" : "text-small font-medium text-ink"}>
        {label}
      </label>
      <div className="relative">
        {leading ? (
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint">{leading}</span>
        ) : null}
        <select
          id={fieldId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`w-full rounded-[var(--radius-sm)] border bg-surface px-2.5 text-[15px] text-ink transition-colors duration-[var(--duration-fast)] focus:border-brand ${
            size === "sm" ? "h-9 text-small" : "h-11"
          } ${leading ? "pl-9" : ""} ${error ? "border-danger" : "border-line"} ${className}`}
          {...props}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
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
