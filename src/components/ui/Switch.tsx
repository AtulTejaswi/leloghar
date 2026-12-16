import type { InputHTMLAttributes } from "react";

export type SwitchProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "role"> & {
  label: string;
  error?: string;
};

/** On/off switch. Same form name and values as a checkbox. */
export function Switch({ label, error, id, className = "", ...props }: SwitchProps) {
  const fieldId = id ?? props.name ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={fieldId} className="flex min-h-11 cursor-pointer items-center gap-3">
        <span className="relative inline-flex">
          <input id={fieldId} type="checkbox" role="switch" className="peer sr-only" {...props} />
          <span
            aria-hidden
            className="block h-6 w-11 rounded-full border border-line bg-well transition-colors duration-[var(--duration-fast)] peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand"
          />
          <span
            aria-hidden
            className={`pointer-events-none absolute left-1 top-1 size-4 rounded-full bg-surface shadow-[var(--shadow-card)] transition-transform duration-[var(--duration-fast)] peer-checked:translate-x-5 ${className}`}
          />
        </span>
        <span className="text-sm text-ink">{label}</span>
      </label>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </div>
  );
}
