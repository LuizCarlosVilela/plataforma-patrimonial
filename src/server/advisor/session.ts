import { getSessionUser } from "@/server/auth/session";

/** Id do usuário autenticado (sessão por cookie) ou null. */
export async function getCurrentUserId(): Promise<string | null> {
  const user = await getSessionUser();
  return user?.id ?? null;
}
