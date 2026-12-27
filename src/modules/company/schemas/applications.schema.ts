import { z } from "zod";

export const APPLICATION_INBOX_STATUSES = [
  "Pendiente",
  "En revisión",
  "Preseleccionado",
  "Entrevista",
  "Contratado",
  "Descartado",
] as const;

export const applicationInboxStatusSchema = z.enum(APPLICATION_INBOX_STATUSES, {
  message: "Estado de postulación inválido.",
});

export type ApplicationInboxStatus = z.infer<typeof applicationInboxStatusSchema>;

export const interviewDetailsSchema = z.object({
  date: z.string().trim().min(1, "La fecha de entrevista es obligatoria."),
  time: z.string().trim().optional(),
  modality: z.enum(["presencial", "virtual"], {
    message: "La modalidad debe ser presencial o virtual.",
  }),
  locationOrLink: z
    .string()
    .trim()
    .min(2, "Indica el lugar o enlace de la entrevista.")
    .max(500, "El lugar o enlace es demasiado largo."),
  notes: z.string().max(2000, "Las notas no pueden exceder 2000 caracteres.").optional(),
  scheduledAt: z.string().optional(),
  status: z
    .enum(["pending", "confirmed", "rescheduled", "cancelled", "completed"])
    .optional(),
  candidateResponseNotes: z.string().optional(),
  proposedDate: z.string().optional(),
  proposedTime: z.string().optional(),
  respondedAt: z.string().optional(),
});

export type ApplicationInterviewInput = z.infer<typeof interviewDetailsSchema>;

export const getCompanyApplicationsInboxSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
});

export type GetCompanyApplicationsInboxInput = z.infer<
  typeof getCompanyApplicationsInboxSchema
>;

export const updateApplicationStatusSchema = z
  .object({
    companyId: z.string().uuid("ID de empresa inválido.").optional(),
    applicationId: z.string().uuid("ID de postulación inválido."),
    status: applicationInboxStatusSchema,
  })
  .refine((val) => val.status !== "Contratado", {
    path: ["status"],
    message:
      "Para contratar al candidato debes utilizar el asistente oficial de contratación (Formalizar Contratación).",
  });

export type UpdateApplicationStatusInput = z.infer<
  typeof updateApplicationStatusSchema
>;

export const scheduleApplicationInterviewSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  applicationId: z.string().uuid("ID de postulación inválido."),
  interview: interviewDetailsSchema,
});

export type ScheduleApplicationInterviewInput = z.infer<
  typeof scheduleApplicationInterviewSchema
>;

export const updateApplicationNotesSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  applicationId: z.string().uuid("ID de postulación inválido."),
  notes: z.string().max(4000, "Las notas internas no pueden exceder 4000 caracteres."),
});

export type UpdateApplicationNotesInput = z.infer<
  typeof updateApplicationNotesSchema
>;

export const updateApplicationRatingSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  applicationId: z.string().uuid("ID de postulación inválido."),
  rating: z
    .number()
    .int("La calificación debe ser un número entero.")
    .min(1, "La calificación mínima es 1.")
    .max(5, "La calificación máxima es 5."),
});

export type UpdateApplicationRatingInput = z.infer<
  typeof updateApplicationRatingSchema
>;

export const registerApplicantContactSchema = z.object({
  companyId: z.string().uuid("ID de empresa inválido.").optional(),
  candidateId: z.string().uuid("ID de candidato inválido."),
  vacancyId: z.string().uuid("ID de vacante inválido.").optional().nullable(),
  vacancyTitle: z
    .string()
    .trim()
    .min(1, "El título de la vacante es obligatorio.")
    .max(200, "El título de la vacante es demasiado largo."),
});

export type RegisterApplicantContactInput = z.infer<
  typeof registerApplicantContactSchema
>;
