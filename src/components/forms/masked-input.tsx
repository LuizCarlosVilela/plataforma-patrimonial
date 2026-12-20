"use client";

import { useState } from "react";
import { maskCnpj, maskCpf, maskPhone } from "@/lib/masks";

const MASKS = {
  cpf: { apply: maskCpf, placeholder: "000.000.000-00", autoComplete: "off" },
  phone: { apply: maskPhone, placeholder: "(00) 00000-0000", autoComplete: "tel-national" },
  cnpj: { apply: maskCnpj, placeholder: "00.000.000/0000-00", autoComplete: "off" },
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
      inputMode={mask === "cnpj" ? "text" : "numeric"}
      placeholder={placeholder}
      autoComplete={autoComplete}
      value={value}
      onChange={(e) => setValue(apply(e.target.value))}
    />
  );
}
