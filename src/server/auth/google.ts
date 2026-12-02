export const STATE_COOKIE = "google_oauth_state";

/** Mesmo caminho que o NextAuth usava, para reaproveitar a URI já cadastrada no Google. */
export function redirectUri(requestUrl: string): string {
  const base = process.env.NEXTAUTH_URL || new URL(requestUrl).origin;
  return new URL("/api/auth/callback/google", base).toString();
}

export interface GoogleProfile {
  email: string;
  name: string;
}

/**
 * Valida as claims de um id_token recebido diretamente do endpoint de token do Google
 * (canal TLS autenticado, por isso a assinatura não é reverificada aqui).
 */
export function readIdToken(idToken: string, clientId: string): GoogleProfile | null {
  try {
    const claims = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString("utf8"));
    const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
    if (!issuerOk || claims.aud !== clientId || claims.exp * 1000 < Date.now()) return null;
    if (claims.email_verified !== true || typeof claims.email !== "string") return null;
    const email = claims.email.toLowerCase();
    return { email, name: typeof claims.name === "string" ? claims.name.slice(0, 100) : email.split("@")[0] };
  } catch {
    return null;
  }
}
