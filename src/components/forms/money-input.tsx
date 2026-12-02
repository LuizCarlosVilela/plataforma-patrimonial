"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney, maskMoney, parseMoney } from "@/lib/masks";

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "defaultValue" | "type"> & {
  /** Controlado: texto já mascarado. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Não controlado (formulários com server action). */
  defaultValue?: number;
  allowNegative?: boolean;
};

export function MoneyInput({ value, onValueChange, defaultValue, allowNegative = false, ...props }: Props) {
  const initial = defaultValue === undefined ? "" : formatMoney(defaultValue);
  const [inner, setInner] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const shown = value ?? inner;
  const set = (next: string) => {
    setInner(next);
    onValueChange?.(next);
  };

  // O React limpa o formulário após a action; o estado precisa acompanhar.
  useEffect(() => {
    const form = ref.current?.form;
    const reset = () => setInner(initial);
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initial]);

  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode="decimal"
      placeholder={props.placeholder ?? "0,00"}
      value={shown}
      onChange={(e) => {
        // teclados que só têm ponto: o ponto digitado vira a vírgula dos centavos
        const typedDot = (e.nativeEvent as InputEvent).data === ".";
        const caretAtEnd = e.target.selectionStart === e.target.value.length;
        const raw = typedDot && caretAtEnd ? `${e.target.value.slice(0, -1)},` : e.target.value;
        set(maskMoney(raw, allowNegative));
      }}
      onPaste={(e) => {
        const pasted = parseMoney(e.clipboardData.getData("text"));
        if (!Number.isFinite(pasted)) return;
        e.preventDefault();
        set(maskMoney(formatMoney(pasted), allowNegative));
      }}
      onBlur={() => {
        const n = parseMoney(shown);
        if (Number.isFinite(n)) set(formatMoney(n));
      }}
    />
  );
}
