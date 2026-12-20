"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { toCsv } from "@/lib/csv";

export function ExportCsv({ rows, filename }: { rows: string[][]; filename: string }) {
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-3">
      <Link href="/reports/export" className="text-sm text-indigo-400 hover:underline">Filtros e PDF</Link>
      <button
        type="button"
        onClick={download}
        disabled={rows.length < 2}
        className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-2 px-4 rounded-xl text-sm font-medium"
      >
        <Download className="w-4 h-4" />
        Exportar CSV
      </button>
    </div>
  );
}
