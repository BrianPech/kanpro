import { z } from "zod";

export const ticketCategorySchema = z.enum([
  "cuenta_acceso",
  "pagos_creditos",
  "verificacion_documentos",
  "vacantes_postulaciones",
  "fallo_tecnico",
]);

export const ticketPrioritySchema = z.enum(["urgente", "alta", "media", "baja"]);

export const ticketStatusSchema = z.enum([
  "abierto",
  "en_proceso",
  "resuelto",
  "cerrado",
]);

export const nonEmptyIdSchema = z
  .string()
  .trim()
  .min(1, "El identificador no puede estar vacío.")
  .max(128, "Identificador demasiado largo.");

export const createSupportTicketSchema = z.object({
  userId: z.string().trim().min(1).max(128).optional(),
  userEmail: z.string().trim().email("Correo electrónico inválido.").max(255),
  userName: z.string().trim().min(1, "El nombre es obligatorio.").max(200),
  subject: z.string().trim().min(1, "El asunto es obligatorio.").max(300),
  description: z
    .string()
    .trim()
    .min(1, "La descripción es obligatoria.")
    .max(5000),
  category: ticketCategorySchema,
  priority: ticketPrioritySchema,
});

export const addTicketMessageSchema = z.object({
  ticketId: nonEmptyIdSchema,
  message: z
    .string()
    .trim()
    .min(1, "El mensaje no puede estar vacío.")
    .max(5000),
  isInternalNote: z.boolean().default(false),
});

export const updateTicketStatusSchema = z.object({
  ticketId: nonEmptyIdSchema,
  newStatus: ticketStatusSchema,
  newPriority: ticketPrioritySchema.optional(),
});

export const searchUserForSupportSchema = z.object({
  query: z.string().max(200),
});

export const sendDirectUserNotificationSchema = z.object({
  userId: nonEmptyIdSchema,
  title: z.string().trim().min(1, "El título es obligatorio.").max(200),
  message: z.string().trim().min(1, "El mensaje es obligatorio.").max(2000),
});

export const adjustCompanyCreditsSchema = z.object({
  companyId: nonEmptyIdSchema,
  creditAmount: z
    .number()
    .int("La cantidad de créditos debe ser un entero.")
    .min(-100000)
    .max(100000),
});

export const quickResetUserStatusSchema = z.object({
  userId: nonEmptyIdSchema,
  isVerified: z.boolean(),
});

export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;
export type AddTicketMessageInput = z.infer<typeof addTicketMessageSchema>;
export type UpdateTicketStatusInput = z.infer<typeof updateTicketStatusSchema>;
export type SendDirectUserNotificationInput = z.infer<
  typeof sendDirectUserNotificationSchema
>;
export type AdjustCompanyCreditsInput = z.infer<
  typeof adjustCompanyCreditsSchema
>;
export type QuickResetUserStatusInput = z.infer<
  typeof quickResetUserStatusSchema
>;
