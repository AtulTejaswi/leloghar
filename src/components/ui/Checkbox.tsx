import type { InputHTMLAttributes } from "react";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & {
  label: string;
  error?: string;
};

export function Checkbox({ label, error, id, className = "", ...props }: CheckboxProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1.5">
        <input
          id={fieldId}
          type="checkbox"
          className={`mt-1 size-4 shrink-0 accent-brand ${className}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          {...props}
        />
        <span className="text-sm leading-relaxed text-ink">{label}</span>
      </label>
      {error ? (
        <p id={`${fieldId}-error`} className="text-[13px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
