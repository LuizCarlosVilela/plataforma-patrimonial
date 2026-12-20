import type { NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { getSessionUser } from "@/server/auth/session";
import { exportRows, getExport, parseExportFilters } from "@/server/queries/export";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return new Response("Não autenticado", { status: 401 });
  const filters = parseExportFilters(Object.fromEntries(request.nextUrl.searchParams));
  const { items, truncated } = await getExport(user.id, filters);
  if (truncated) return new Response("Muitos lançamentos para uma exportação; reduza o período.", { status: 413 });
  return new Response(toCsv(exportRows(items)), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="extrato-${filters.from}-a-${filters.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
