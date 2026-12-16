import type { InputHTMLAttributes } from "react";

export type SegmentedControlProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "defaultValue" | "value"> & {
  options: { value: string; label: string }[];
  /** Spoken name for the group. */
  label: string;
  /** Show the group name above the control. Hidden on screen by default. */
  showLabel?: boolean;
  /** Value checked on first render. Defaults to the first option. */
  defaultValue?: string;
  /** Set for a controlled control. Pair with onValueChange. */
  value?: string;
  onValueChange?: (value: string) => void;
};

/**
 * Buy / Rent style control. Real radio inputs styled with peer, so it works
 * in a plain GET form with no JavaScript. Can also be controlled with value.
 */
export function SegmentedControl({
  options,
  label,
  showLabel = false,
  name,
  defaultValue,
  value,
  onValueChange,
  className = "",
  ...props
}: SegmentedControlProps) {
  const initial = defaultValue ?? options[0]?.value;
  const controlled = value !== undefined;

  return (
    <fieldset className={className}>
      <legend className={showLabel ? "mb-1.5 text-small font-medium text-ink" : "sr-only"}>{label}</legend>
      <div className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-medium text-ink-soft transition-colors duration-[var(--duration-fast)] has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand hover:text-ink"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              {...(controlled
                ? { checked: value === option.value, onChange: () => onValueChange?.(option.value) }
                : { defaultChecked: option.value === initial })}
              className="sr-only"
              {...props}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
