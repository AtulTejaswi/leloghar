import type { InputHTMLAttributes } from "react";

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  error?: string;
};

export function Checkbox({ label, error, id, className = "", ...props }: CheckboxProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-2">
        <input
          id={fieldId}
          type="checkbox"
          className={`mt-1 size-4 shrink-0 rounded-[3px] border-line accent-brand ${className}`}
          aria-invalid={error ? true : undefined}
          {...props}
        />
        <label htmlFor={fieldId} className="text-sm leading-relaxed text-ink">
          {label}
        </label>
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </div>
  );
}
