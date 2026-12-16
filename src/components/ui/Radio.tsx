import type { InputHTMLAttributes } from "react";

export type RadioOption = { value: string; label: string; hint?: string };

export type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> & {
  label: string;
  options: RadioOption[];
  error?: string;
};

/** A labelled group of radio buttons. */
export function Radio({ label, options, error, id, name, className = "", ...props }: RadioProps) {
  const groupId = id ?? name ?? label.toLowerCase().replace(/\s+/g, "-");

  return (
    <fieldset className="flex flex-col gap-1.5" aria-invalid={error ? true : undefined}>
      <legend className="text-small font-medium text-ink">{label}</legend>
      <div className={`flex flex-wrap gap-x-4 gap-y-1 ${className}`}>
        {options.map((option, index) => {
          const optionId = `${groupId}-${option.value}`;
          const inputId = index === 0 ? undefined : optionId;
          return (
            <div key={option.value} className="flex min-h-11 items-center gap-2">
              <input
                id={inputId}
                type="radio"
                name={name}
                value={option.value}
                className="size-4 accent-brand"
                {...props}
              />
              <label htmlFor={inputId ?? groupId} className="text-sm text-ink">
                {option.label}
                {option.hint ? <span className="block text-[13px] text-ink-soft">{option.hint}</span> : null}
              </label>
            </div>
          );
        })}
      </div>
      {error ? <p className="text-[13px] text-danger">{error}</p> : null}
    </fieldset>
  );
}
