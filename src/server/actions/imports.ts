"use server";

import { revalidatePath } from "next/cache";
import { MAX_FILE_BYTES, MAX_ROWS } from "@/lib/bank-file";
import { requireUser } from "@/server/auth/session";
import { toResult, UserError } from "@/server/services/common";
import { confirmImport, previewImport } from "@/server/services/imports";

/** Campos: file, accountId, invert ("on"). */
async function input(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) throw new UserError("Escolha um arquivo OFX ou CSV");
  if (file.size > MAX_FILE_BYTES) throw new UserError(`Arquivo muito grande (máximo ${MAX_FILE_BYTES / 1024} KB)`);
  return {
    accountId: String(form.get("accountId") ?? ""),
    bytes: new Uint8Array(await file.arrayBuffer()),
    invert: form.get("invert") === "on",
  };
}

export async function previewStatement(form: FormData) {
  const user = await requireUser();
  return toResult(async () => previewImport(user.id, await input(form)));
}

/** Além dos campos do preview, `rows`: posições escolhidas, separadas por vírgula (curto, para caber no limite). */
export async function importStatement(form: FormData) {
  const user = await requireUser();
  const result = await toResult(async () => {
    const rows = String(form.get("rows") ?? "").split(",").filter(Boolean).slice(0, MAX_ROWS).map(Number);
    if (!rows.length) throw new UserError("Selecione ao menos um lançamento");
    return confirmImport(user.id, await input(form), rows);
  });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
