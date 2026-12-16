"use client";

import { useState } from "react";
import { Button } from "./Button";
import { Input, type InputProps } from "./Input";

/** Strength in plain words, never a coloured bar. */
export function passwordStrength(value: string): { label: string; hint: string } | null {
  if (!value) return null;
  if (value.length < 8) return { label: "Too short", hint: "Strength: Too short. Use at least 8 characters." };
  let score = 0;
  if (/[A-Za-z]/.test(value) && /\d/.test(value)) score += 1;
  if (value.length >= 12) score += 1;
  if (/[^A-Za-z0-9]/.test(value) || (/[a-z]/.test(value) && /[A-Z]/.test(value))) score += 1;
  if (score === 0) return { label: "Weak", hint: "Strength: Weak. Add a number or a symbol." };
  if (score === 1) return { label: "Fair", hint: "Strength: Fair. Make it longer or add a symbol." };
  if (score === 2) return { label: "Good", hint: "Strength: Good. Add one more symbol or digit for strong." };
  return { label: "Strong", hint: "Strength: Strong." };
}

export type PasswordInputProps = Omit<InputProps, "type" | "trailing"> & {
  /** Show a strength hint in words while the user types. Use for new passwords only. */
  showStrength?: boolean;
};

/** Password field with a Show/Hide toggle in the label row. */
export function PasswordInput({ showStrength = false, hint, onChange, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState(typeof props.defaultValue === "string" ? props.defaultValue : "");
  const strength = showStrength ? passwordStrength(value) : null;

  return (
    <Input
      {...props}
      type={visible ? "text" : "password"}
      hint={strength ? strength.hint : hint}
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
