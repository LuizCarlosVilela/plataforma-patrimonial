"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { fieldClass } from "@/lib/form";
import { MAX_FILE_BYTES, MAX_ROWS } from "@/lib/bank-file";
import { cn, formatBRL } from "@/lib/utils";
import { importStatement, previewStatement } from "@/server/actions/imports";
import type { PreviewRow } from "@/server/services/imports";

interface Preview {
  rows: PreviewRow[];
  invalid: number;
  isCard: boolean;
}

const button = "px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50";

export function ImportForm({ accounts }: { accounts: { id: string; name: string; type: string }[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? "");
  const [invert, setInvert] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [pending, start] = useTransition();

  if (!accounts.length) {
    return (
      <p className="text-sm text-slate-400">
        <Link href="/accounts" className="text-indigo-400 hover:underline">Crie uma conta</Link> antes de importar.
      </p>
    );
  }

  // Qualquer mudança no arquivo, na conta ou no sinal invalida a prévia.
  const reset = () => {
    setPreview(null);
    setError("");
    setDone("");
  };

  const form = () => {
    const data = new FormData();
    if (file) data.set("file", file);
    data.set("accountId", accountId);
    if (invert) data.set("invert", "on");
    return data;
  };

  function read() {
    reset();
    if (!file) return setError("Escolha um arquivo OFX ou CSV");
    if (file.size > MAX_FILE_BYTES) return setError(`Arquivo muito grande (máximo ${MAX_FILE_BYTES / 1024} KB)`);
    start(async () => {
      const result = await previewStatement(form());
      if (!result.ok) return setError(result.error);
      setPreview(result);
      // Parecidos e entradas em cartão (em geral o pagamento da fatura) começam desmarcados.
      setSelected(new Set(result.rows.filter((r) => r.status === "NEW" && !(result.isCard && r.type === "INCOME")).map((r) => r.key)));
    });
  }

  function confirm() {
    const data = form();
    data.set("rows", preview!.rows.flatMap((r, i) => (selected.has(r.key) ? [i] : [])).join(","));
    start(async () => {
      const result = await importStatement(data);
      if (!result.ok) return setError(result.error);
      setPreview(null);
      setError("");
      setDone(`${result.count} lançamento(s) importado(s).`);
    });
  }

  const toggle = (key: string) => {
    const next = new Set(selected);
    if (!next.delete(key)) next.add(key);
    setSelected(next);
  };
  const open = preview?.rows.filter((r) => r.status !== "IMPORTED") ?? [];

  return (
    <div className="space-y-4">
      <section className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
        <label className="block text-sm text-slate-300">
          Conta ou cartão
          <select className={cn(fieldClass, "mt-1")} value={accountId} disabled={pending} onChange={(e) => { setAccountId(e.target.value); reset(); }}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}{a.type === "CREDIT_CARD" ? " (cartão)" : ""}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm text-slate-300">
          Arquivo OFX ou CSV (até {MAX_FILE_BYTES / 1024} KB e {MAX_ROWS} lançamentos)
          <input type="file" accept=".ofx,.csv,.txt" className={cn(fieldClass, "mt-1")} disabled={pending} onChange={(e) => { setFile(e.target.files?.[0] ?? null); reset(); }} />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={invert} disabled={pending} onChange={(e) => { setInvert(e.target.checked); reset(); }} />
          Inverter sinais (quando o arquivo traz as despesas como valores positivos)
        </label>
        <button type="button" className={button} onClick={read} disabled={pending}>{pending ? "Aguarde..." : "Ver prévia"}</button>
      </section>

      {error && <p role="alert" className="text-sm text-rose-400">{error}</p>}
      {done && (
        <p role="status" className="text-sm text-emerald-400">
          {done} <Link href="/transactions" className="underline">Ver transações</Link>
        </p>
      )}

      {preview && (
        <section data-testid="import-preview" className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 space-y-3">
          <p className="text-sm text-slate-300">
            {preview.rows.length} no arquivo · {preview.rows.length - open.length} já importado(s)
            {preview.invalid > 0 && ` · ${preview.invalid} linha(s) ilegível(is)`}
          </p>
          {preview.isCard && (
            <p className="text-xs text-slate-400">
              Entradas no cartão começam desmarcadas: o pagamento da fatura deve ser feito em Cartões. Marque só os estornos.
            </p>
          )}
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" checked={open.length > 0 && selected.size === open.length} onChange={(e) => setSelected(new Set(e.target.checked ? open.map((r) => r.key) : []))} />
            Selecionar todos
          </label>
          <ul className="divide-y divide-slate-800">
            {preview.rows.map((r) => (
              <li key={r.key} data-testid="import-row">
                <label className={cn("flex items-center gap-3 py-2 text-sm", r.status === "IMPORTED" && "opacity-50")}>
                  <input type="checkbox" checked={selected.has(r.key)} disabled={r.status === "IMPORTED"} onChange={() => toggle(r.key)} />
                  <span className="text-slate-400 shrink-0">{r.date.split("-").reverse().join("/")}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-slate-200">{r.description}</span>
                    {r.status !== "NEW" && (
                      <span className="block text-xs text-slate-400">{r.status === "IMPORTED" ? "Já importado" : "Parece já estar lançado"}</span>
                    )}
                  </span>
                  <span className={cn("shrink-0", r.type === "EXPENSE" ? "text-rose-400" : "text-emerald-400")}>
                    {r.type === "EXPENSE" ? "-" : "+"}{formatBRL(r.amount)}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className={button} onClick={confirm} disabled={pending || !selected.size}>
            {pending ? "Aguarde..." : `Importar ${selected.size} lançamento(s)`}
          </button>
        </section>
      )}
    </div>
  );
}
