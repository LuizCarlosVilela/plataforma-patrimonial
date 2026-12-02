"use client";

import { Download } from "lucide-react";

/** Evita que planilhas interpretem o texto do usuário como fórmula. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function ExportCsv({ rows, filename }: { rows: string[][]; filename: string }) {
  function download() {
    const csv = rows.map((r) => r.map(cell).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <button
      type="button"
      onClick={download}
      disabled={rows.length < 2}
      className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-2 px-4 rounded-xl text-sm font-medium"
    >
      <Download className="w-4 h-4" />
      Exportar CSV
    </button>
  );
}
