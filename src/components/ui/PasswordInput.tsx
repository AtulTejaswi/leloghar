"use client";

import { useState } from "react";
import { Button } from "./Button";
import { Input, type InputProps } from "./Input";

/** Strength in plain words, never a coloured bar. */
function strengthHint(value: string): string | null {
  if (!value) return null;
  if (value.length < 8) return "Strength: Too short. Use at least 8 characters.";
  const score =
    (/[A-Za-z]/.test(value) && /\d/.test(value) ? 1 : 0) +
    (value.length >= 12 ? 1 : 0) +
    (/[^A-Za-z0-9]/.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value)) ? 1 : 0);
  const words = [
    "Weak. Add a number or a symbol.",
    "Fair. Make it longer or add a symbol.",
    "Good. Add one more symbol or digit for strong.",
    "Strong.",
  ];
  return `Strength: ${words[score]}`;
}

export type PasswordInputProps = Omit<InputProps, "type" | "trailing"> & {
  /** Show a strength hint in words while the user types. Use for new passwords only. */
  showStrength?: boolean;
};

/** Password field with a Show/Hide toggle in the label row. */
export function PasswordInput({ showStrength = false, hint, onChange, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState(typeof props.defaultValue === "string" ? props.defaultValue : "");

  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      hint={showStrength ? (strengthHint(value) ?? hint) : hint}
      onChange={(event) => {
        setValue(event.target.value);
        onChange?.(event);
      }}
      trailing={
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="-my-1 h-7 px-2 text-[13px] text-ink-soft"
        >
          {visible ? "Hide" : "Show"}
        </Button>
      }
    />
  );
}
