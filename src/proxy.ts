import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/server/auth/token";

const CLIENT_PREFIXES = ["/dashboard", "/accounts", "/transactions", "/goals", "/concierge", "/wealth", "/planning", "/reports", "/categories", "/profile", "/more", "/cards", "/budgets", "/tags", "/calendar", "/performance", "/import"];

function matchesPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  // Rotas públicas
  if (
    matchesPrefix(pathname, "/login") ||
    matchesPrefix(pathname, "/register") ||
    matchesPrefix(pathname, "/api/auth")
  ) {
    return NextResponse.next();
  }

  const session = verifyToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (!session) {
    // Visitante na raiz vê a página de apresentação.
    if (pathname === "/") return NextResponse.rewrite(new URL("/welcome", request.url));
    if (matchesPrefix(pathname, "/api")) {
      return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const isClientRoute = CLIENT_PREFIXES.some((p) => matchesPrefix(pathname, p));
  const isAdvisorRoute = pathname === "/" || matchesPrefix(pathname, "/clients");

  if (session.role === "CLIENT" && isAdvisorRoute) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (session.role !== "CLIENT" && isClientRoute) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/clients/:path*",
    "/dashboard/:path*",
    "/accounts/:path*",
    "/transactions/:path*",
    "/goals/:path*",
    "/concierge/:path*",
    "/wealth/:path*",
    "/planning/:path*",
    "/reports/:path*",
    "/categories/:path*",
    "/profile/:path*",
    "/more/:path*",
    "/cards/:path*",
    "/budgets/:path*",
    "/tags/:path*",
    "/calendar/:path*",
    "/performance/:path*",
    "/import/:path*",
    "/api/advisor/:path*",
  ],
};
