"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth/session";
import { toResult } from "@/server/services/common";
import { payCardInvoice, undoCardPayment, type PayInvoiceInput } from "@/server/services/invoices";

export async function payInvoice(input: PayInvoiceInput) {
  const user = await requireUser();
  const result = await toResult(() => payCardInvoice(user.id, input));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

export async function undoInvoicePayment(paymentId: string) {
  const user = await requireUser();
  const result = await toResult(() => undoCardPayment(user.id, paymentId));
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
