import { z } from "zod";

export const DOSSIER_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const MAX_DOSSIER_FILE_BYTES = 2 * 1024 * 1024;

export const getEmployeeDossierSchema = z.object({
  employeeId: z
    .string()
    .trim()
    .min(1, "Identificador de colaborador inválido."),
});

export type GetEmployeeDossierInput = z.infer<typeof getEmployeeDossierSchema>;

export const uploadDossierDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "El título o nombre del documento es obligatorio.")
    .max(200, "El título del documento es demasiado largo."),
  fileSize: z
    .number()
    .positive("No se proporcionó un archivo válido para cargar.")
    .max(
      MAX_DOSSIER_FILE_BYTES,
      "El tamaño máximo permitido para documentos es 2 MB."
    ),
  fileType: z.enum(DOSSIER_ALLOWED_MIME_TYPES, {
    message:
      "Formato no permitido. Solo se admiten archivos PDF o imágenes (JPG, PNG, WEBP).",
  }),
  employeeId: z.string().uuid("Identificador de colaborador inválido."),
  candidateId: z
    .string()
    .uuid("Identificador de candidato inválido.")
    .optional(),
  docType: z.string().trim().min(1).default("comprobante_estudios"),
});

export type UploadDossierDocumentMetaInput = z.infer<
  typeof uploadDossierDocumentSchema
>;
