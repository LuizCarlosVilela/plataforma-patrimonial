import { formatBRL } from "@/lib/utils";

const LINES = [
  { key: "income", label: "Receitas", color: "#7d9f80" },
  { key: "spent", label: "Despesas", color: "#c4675a" },
] as const;

const short = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "");

/** Gráfico de linha ou barras das receitas e despesas por mês, em SVG puro. */
export function SeriesChart({ data, mode }: { data: { month: string; income: number; spent: number }[]; mode: "line" | "bar" }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.income, d.spent]));
  const x = (i: number) => (i + 0.5) * (300 / data.length);
  const y = (v: number) => 110 - (v / max) * 100;
  return (
    <div data-testid={`chart-${mode}`} className="bg-slate-900/70 border border-slate-800 rounded-xl p-4">
      <svg viewBox="0 0 300 125" className="w-full" role="img" aria-label="Receitas e despesas por mês">
        <line x1="0" y1="110" x2="300" y2="110" stroke="#37383f" />
        {LINES.map((line, li) =>
          mode === "line" ? (
            <g key={line.key}>
              <polyline fill="none" stroke={line.color} strokeWidth="2" points={data.map((d, i) => `${x(i)},${y(d[line.key])}`).join(" ")} />
              {data.map((d, i) => (
                <circle key={d.month} cx={x(i)} cy={y(d[line.key])} r="2.5" fill={line.color} />
              ))}
            </g>
          ) : (
            data.map((d, i) => (
              <rect key={`${line.key}-${d.month}`} x={x(i) - 10 + li * 11} y={y(d[line.key])} width="9" height={110 - y(d[line.key])} fill={line.color} />
            ))
          ),
        )}
        {data.map((d, i) => (
          <text key={d.month} x={x(i)} y="122" textAnchor="middle" fontSize="9" fill="#86837d">{short(d.month)}</text>
        ))}
      </svg>
      <p className="flex gap-4 text-xs text-slate-400 mt-2">
        {LINES.map((l) => (
          <span key={l.key} className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: l.color }} />
            {l.label}
          </span>
        ))}
      </p>
      <table className="w-full text-xs mt-3">
        <tbody>
          {data.map((d) => (
            <tr key={d.month} className="border-t border-slate-800">
              <th scope="row" className="text-left font-normal text-slate-400 py-1">{short(d.month)}/{d.month.slice(2, 4)}</th>
              <td className="text-right text-emerald-400">{formatBRL(d.income)}</td>
              <td className="text-right text-rose-400">{formatBRL(d.spent)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
