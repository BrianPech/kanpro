import { z } from "zod";

const CONTROL_AND_ZERO_WIDTH_RE = /[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g;

export const loginEmailSchema = z
  .string()
  .transform((val) => val.replace(CONTROL_AND_ZERO_WIDTH_RE, "").trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(1, "Ingresa tu correo electrónico.")
      .max(254, "El correo electrónico es demasiado largo.")
      .email("Ingresa un correo electrónico válido.")
  );

export const loginSchema = z.object({
  email: loginEmailSchema,
  password: z
    .string()
    .transform((val) => val.replace(/\u0000/g, ""))
    .pipe(
      z
        .string()
        .min(8, "La contraseña debe tener al menos 8 caracteres.")
        .max(128, "La contraseña no puede superar 128 caracteres.")
    ),
});

export type LoginFormValues = z.infer<typeof loginSchema>;


