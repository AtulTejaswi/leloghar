import type { TextareaHTMLAttributes } from "react";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
  hint?: string;
  error?: string;
  size?: "sm" | "md";
};

export function Textarea({ label, hint, error, size = "md", id, className = "", ...props }: TextareaProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={fieldId} className="text-small font-medium text-ink">
        {label}
      </label>
      <textarea
        id={fieldId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full rounded-[var(--radius-sm)] border bg-surface px-3 py-2 text-[15px] text-ink transition-colors duration-[var(--duration-fast)] placeholder:text-ink-faint focus:border-brand ${
          size === "sm" ? "text-small" : ""
        } ${error ? "border-danger" : "border-line"} ${className}`}
        {...props}
      />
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
