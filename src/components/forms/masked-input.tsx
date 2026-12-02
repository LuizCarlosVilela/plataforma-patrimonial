"use client";

import { useState } from "react";
import { maskCpf, maskPhone } from "@/lib/masks";

const MASKS = {
  cpf: { apply: maskCpf, placeholder: "000.000.000-00", autoComplete: "off" },
  phone: { apply: maskPhone, placeholder: "(00) 00000-0000", autoComplete: "tel-national" },
};

export function MaskedInput({
  mask,
  name,
  defaultValue,
  className,
}: {
  mask: keyof typeof MASKS;
  name: string;
  defaultValue: string;
  className?: string;
}) {
  const { apply, placeholder, autoComplete } = MASKS[mask];
  const [value, setValue] = useState(() => apply(defaultValue));

  return (
    <input
      name={name}
      className={className}
      inputMode="numeric"
      placeholder={placeholder}
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => setValue(apply(e.target.value))}
    />
  );
}
