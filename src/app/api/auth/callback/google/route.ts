import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { readIdToken, redirectUri, STATE_COOKIE } from "@/server/auth/google";
import { createSession } from "@/server/auth/session";

export async function GET(request: NextRequest) {
  const fail = (reason = "google") => NextResponse.redirect(new URL(`/login?error=${reason}`, request.url));
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  if (!clientId || !clientSecret || !code || !state || state !== request.cookies.get(STATE_COOKIE)?.value) {
    return fail();
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri(request.url),
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return fail();
  const { id_token: idToken } = (await tokenResponse.json()) as { id_token?: string };
  const profile = idToken ? readIdToken(idToken, clientId) : null;
  if (!profile) return fail();

  let user = await prisma.user.findUnique({
    where: { email: profile.email },
    select: { id: true, role: true, passwordHash: true },
  });
  // O cadastro por senha não confirma o e-mail: vincular automaticamente permitiria que
  // alguém pré-registrasse o e-mail de outra pessoa e compartilhasse a conta dela.
  if (user?.passwordHash) return fail("google-password");
  user ??= await prisma.user.create({
    data: { email: profile.email, name: profile.name, role: "CLIENT" },
    select: { id: true, role: true, passwordHash: true },
  });

  await createSession(user.id);
  const response = NextResponse.redirect(new URL(user.role === "CLIENT" ? "/dashboard" : "/", request.url));
  response.cookies.delete(STATE_COOKIE);
  return response;
}
