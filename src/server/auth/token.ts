import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "s1nc_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type SessionRole = "CLIENT" | "ADVISOR" | "ADMIN";

export interface SessionPayload {
  uid: string;
  role: SessionRole;
  exp: number; // epoch seconds
}

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length > 0) return secret;
  if (process.env.NODE_ENV !== "production") {
    // Fallback explícito apenas para desenvolvimento/testes locais.
    return "dev-only-insecure-session-secret-change-me";
  }
  throw new Error("SESSION_SECRET não definido (obrigatório em produção).");
}

function sign(data: string): string {
  return createHmac("sha256", getSecret()).update(data).digest("base64url");
}

export function signToken(payload: SessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

function isRole(value: unknown): value is SessionRole {
  return value === "CLIENT" || value === "ADVISOR" || value === "ADMIN";
}

export function verifyToken(token: string | undefined | null): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  let expected: string;
  try {
    expected = sign(body);
  } catch {
    return null;
  }
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const p = parsed as Record<string, unknown>;
    if (typeof p.uid !== "string" || !isRole(p.role) || typeof p.exp !== "number") return null;
    if (p.exp < Math.floor(Date.now() / 1000)) return null;
    return { uid: p.uid, role: p.role, exp: p.exp };
  } catch {
    return null;
  }
}
