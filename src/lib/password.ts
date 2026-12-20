import { z } from "zod";

export const newPasswordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .refine((value) => value.trim().length > 0, "A senha não pode ter só espaços.");
