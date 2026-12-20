"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-lg bg-[#b08a3e] text-[#16171b] font-medium">
      Imprimir ou salvar em PDF
    </button>
  );
}
