"use client";

import { useRouter } from "next/navigation";
import { Select } from "@/components/ui";

/** Compact select where each option carries its own URL. Used for sort and quick filters. */
export function NavSelect({
  id,
  label,
  labelHidden = false,
  value,
  options,
}: {
  id: string;
  label: string;
  labelHidden?: boolean;
  value: string;
  options: { value: string; label: string; href: string }[];
}) {
  const router = useRouter();

  return (
    <Select
      id={id}
      label={label}
      labelHidden={labelHidden}
      size="sm"
      value={value}
      options={options.map((option) => ({ value: option.value, label: option.label }))}
      onChange={(event) => {
        const next = options.find((option) => option.value === event.target.value);
        if (next) router.push(next.href, { scroll: false });
      }}
      className="w-full"
    />
  );
}
