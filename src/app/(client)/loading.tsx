import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-16 text-slate-400 text-sm">
      <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
      Carregando...
    </div>
  );
}
