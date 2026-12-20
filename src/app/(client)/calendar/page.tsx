import Link from "next/link";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { EditEntryButton } from "@/components/entry/edit-entry-button";
import { getTransactions } from "@/server/queries/transactions";
import { monthRange, parseMonth, today } from "@/lib/finance";
import { cn, formatBRL } from "@/lib/utils";
import { requireUser } from "@/server/auth/session";
import { getCalendar } from "@/server/queries/home";
import { applyDueRecurring } from "@/server/recurring";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string; day?: string; pending?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const month = parseMonth(sp.month);
  const onlyPending = sp.pending === "1";
  await applyDueRecurring(user.id);
  const days = await getCalendar(user.id, month, { onlyPending });
  const byDate = new Map(days.map((d) => [d.date, d]));
  const { gte, lt } = monthRange(month);
  const total = Math.round((lt.getTime() - gte.getTime()) / 86_400_000);
  const todayIso = today().toISOString().slice(0, 10);
  const selected = sp.day?.startsWith(`${month}-`) ? sp.day : month === todayIso.slice(0, 7) ? todayIso : "";
  const current = byDate.get(selected);
  const pending = onlyPending ? "&pending=1" : "";
  // Os mesmos lançamentos do dia, com os dados que o formulário de edição precisa.
  const editable = new Map(
    current
      ? (await getTransactions({ userId: user.id, from: selected, to: selected, pageSize: 1000 })).items.filter((t) => !t.isPredicted).map((t) => [t.id, t])
      : [],
  );

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Calendário</h1>
      <MonthPicker basePath="/calendar" month={month} params={onlyPending ? { pending: "1" } : {}} />
      <Link href={`/calendar?month=${month}${onlyPending ? "" : "&pending=1"}`} className="inline-block text-xs text-indigo-400 hover:underline">
        {onlyPending ? "Mostrar todos os lançamentos" : "Mostrar só pendentes"}
      </Link>

      <div className="grid grid-cols-7 gap-1 text-center">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => (
          <span key={i} className="text-xs text-slate-400">{d}</span>
        ))}
        {Array.from({ length: gte.getUTCDay() }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: total }, (_, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const data = byDate.get(date);
          return (
            <Link
              key={date}
              href={`/calendar?month=${month}&day=${date}${pending}`}
              scroll={false}
              data-testid={`day-${date}`}
              aria-current={date === selected ? "date" : undefined}
              className={cn(
                "min-h-12 rounded-lg border p-1 flex flex-col items-center text-xs",
                date === selected ? "border-indigo-500 bg-slate-800" : "border-transparent bg-slate-900/70",
                date === todayIso ? "text-indigo-300 font-bold" : "text-slate-200",
              )}
            >
              {i + 1}
              {data && (
                <span className="flex gap-0.5 mt-1" aria-label={`${data.items.length} lançamento(s)`}>
                  {data.items.some((t) => t.type === "INCOME") && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />}
                  {data.items.some((t) => t.type === "EXPENSE") && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                  {data.pendingCount > 0 && <span className="w-1.5 h-1.5 rounded-full border border-indigo-400" />}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      <section data-testid="calendar-day" className="space-y-2">
        {!selected && <p className="text-sm text-slate-400">Toque em um dia para ver os lançamentos.</p>}
        {selected && !current && <p className="text-sm text-slate-400">Nenhum lançamento neste dia.</p>}
        {current && (
          <>
            <p className="text-xs text-slate-400">Receitas {formatBRL(current.income)} · Despesas {formatBRL(current.expense)}</p>
            {current.items.map((t) => (
              <div key={t.id} className={cn("flex items-center justify-between gap-2 bg-slate-900/70 border border-slate-800 rounded-xl p-3 text-sm", t.isIgnored && "opacity-70")}>
                <div className="min-w-0 flex-1">
                  <p className="text-white truncate">{t.description}</p>
                  <p className="text-xs text-slate-400 truncate">{t.accountName} · {t.isPredicted ? "prevista" : t.isPaid ? "paga" : "pendente"}{t.isIgnored ? " · ignorada" : ""}</p>
                </div>
                <span className={t.type === "INCOME" ? "text-emerald-400" : t.type === "EXPENSE" ? "text-rose-400" : "text-slate-300"}>
                  {formatBRL(t.amount)}
                </span>
                {editable.has(t.id) && <EditEntryButton tx={editable.get(t.id)!} />}
              </div>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
