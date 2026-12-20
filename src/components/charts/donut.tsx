import { formatBRL } from "@/lib/utils";

export interface Slice {
  id: string | null;
  name: string;
  color: string | null;
  total: number;
  percent: number;
}

// Sem o dourado #b08a3e, cor padrão das categorias criadas pelo usuário.
const FALLBACK = ["#5b7fbd", "#7d9f80", "#c4675a", "#8a7fb0", "#5f8f9e", "#cfc6b4"];
const R = 40;
const C = 2 * Math.PI * R;

export const sliceColor = (slice: { color: string | null }, index: number) => slice.color ?? FALLBACK[index % FALLBACK.length];

/** Rosca em SVG puro com legenda. */
export function Donut({ slices, title, testId }: { slices: Slice[]; title: string; testId?: string }) {
  const total = slices.reduce((s, x) => s + Math.round(x.total * 100), 0) / 100;
  return (
    <div data-testid={testId} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
      <h3 className="font-semibold text-sm text-slate-200 mb-3">{title}</h3>
      {slices.length === 0 ? (
        <p className="text-sm text-slate-400">Sem lançamentos neste mês.</p>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <svg viewBox="0 0 100 100" className="w-32 h-32 shrink-0" role="img" aria-label={`${title}: ${formatBRL(total)}`}>
            {slices.map((s, i) => {
              const before = slices.slice(0, i).reduce((sum, x) => sum + x.total, 0);
              return (
                <circle
                  key={s.id ?? "none"}
                  cx="50"
                  cy="50"
                  r={R}
                  fill="none"
                  stroke={sliceColor(s, i)}
                  strokeWidth="14"
                  strokeDasharray={`${(s.total / total) * C} ${C}`}
                  strokeDashoffset={-(before / total) * C}
                  transform="rotate(-90 50 50)"
                />
              );
            })}
          </svg>
          <ul className="w-full min-w-0 space-y-1">
            {slices.map((s, i) => (
              <li key={s.id ?? "none"} className="flex items-center gap-2 text-sm">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: sliceColor(s, i) }} />
                <span className="text-slate-300 truncate">{s.name}</span>
                <span className="ml-auto text-slate-200 shrink-0">{formatBRL(s.total)}</span>
                <span className="text-xs text-slate-400 w-10 text-right shrink-0">{Math.round(s.percent)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
