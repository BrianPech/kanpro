import { z } from "zod";

// Pre-defined available categories
export const VACANCY_CATEGORIES = [
  "Alimentos y Bebidas",
  "Hotelería y Turismo",
  "Mantenimiento y Limpieza",
  "Ventas y Comercio",
  "Administración y Operaciones",
  "Atención al Cliente",
  "Logística y Transporte",
  "Salud y Belleza",
  "Tecnología y Digital",
  "Otro",
] as const;

// Pre-defined employment types (Jornada)
export const EMPLOYMENT_TYPES = [
  "Tiempo Completo",
  "Medio Tiempo",
  "Por Horas",
] as const;

// Shift schedules (Turno)
export const SHIFT_SCHEDULES = [
  "Matutino",
  "Vespertino",
  "Nocturno",
  "Mixto",
  "Rotativo",
  "Fin de semana",
] as const;

// Contract types (Contratación — paso 2)
export const CONTRACT_TYPES = [
  "Indeterminado",
  "Temporal",
  "Por proyecto",
] as const;

// Pre-defined Yucatan & Riviera Maya Zones
export const PRESET_ZONES = [
  "Centro Mérida",
  "Norte / Altabrisa / Montecristo",
  "Poniente / Caucel",
  "Norte / Las Américas",
  "Francisco de Montejo",
  "Oriente / Kanasín",
  "Paseo de Montejo",
  "Progreso / Costa",
  "Playa del Carmen",
  "Cancún / Zona Hotelera",
  "Tulum",
  "Valladolid",
  "Otra Zona",
] as const;

// Standard benefits list
export const PRESET_BENEFITS = [
  "Prestaciones de Ley (IMSS, Infonavit, Aguinaldo)",
  "Propinas diarias / semanales",
  "Comedor de empleados gratuito",
  "Transporte de personal",
  "Uniformes incluidos",
  "Vales de despensa",
  "Bono de puntualidad y asistencia",
  "Capacitación pagada",
  "Descuentos de la empresa",
  "Seguro de vida",
  "Caja de ahorro",
  "Oportunidad de crecimiento",
] as const;

// Experience levels
export const EXPERIENCE_LEVELS = [
  "Sin experiencia previa",
  "6 meses a 1 año",
  "1 a 2 años",
  "3 a 5 años",
  "5+ años",
] as const;

// Education levels
export const EDUCATION_LEVELS = [
  "Indistinto",
  "Primaria / Secundaria",
  "Preparatoria / Bachillerato",
  "Carrera Técnica",
  "Licenciatura / Profesional",
] as const;

// Step 1: Puesto y Datos Básicos
export const step1Schema = z.object({
  title: z.string().trim().min(3, "El puesto debe tener al menos 3 caracteres"),
  category: z.string().min(1, "Selecciona una categoría laboral"),
  employment_type: z.string().min(1, "Selecciona el tipo de jornada"),
  shift_schedule: z.string().min(1, "Selecciona el horario o turno"),
  positions_available: z.coerce.number().int().min(1, "Mínimo 1 vacante"),
});

// Step 2: Ubicación, Salario y Beneficios
export const step2Schema = z.object({
  location: z.string().min(2, "Ingresa la ciudad o municipio principal"),
  zone: z.string().min(1, "Selecciona o escribe la zona de trabajo"),
  salary_min: z.coerce.number().min(0, "El sueldo mínimo no puede ser negativo").optional().nullable(),
  salary_max: z.coerce.number().min(0, "El sueldo máximo no puede ser negativo").optional().nullable(),
  payment_frequency: z.enum(["semanal", "quincenal", "mensual"]),
  contract_type: z.enum(CONTRACT_TYPES).optional(),
  benefits: z.array(z.string()).default([]),
}).refine((data) => {
  if (data.salary_min && data.salary_max) {
    return data.salary_max >= data.salary_min;
  }
  return true;
}, {
  message: "El sueldo máximo debe ser mayor o igual al mínimo",
  path: ["salary_max"],
});

// Step 3: Descripción & Requisitos
export const step3Schema = z.object({
  description: z.string().min(15, "Escribe una descripción de al menos 15 caracteres"),
  experience_required: z.string().default("Sin experiencia previa"),
  education_level: z.string().default("Indistinto"),
  skills: z.array(z.string()).default([]),
});

const step4BaseSchema = z.object({
  contact_phone: z.string().default(""),
  contact_email: z.string().email("Correo no válido").optional().or(z.literal("")),
  preferred_contact_method: z.enum(["whatsapp", "platform", "both"]).default("whatsapp"),
  is_active: z.boolean().default(true),
});

function validateContactPhone(
  data: { contact_phone?: string; preferred_contact_method?: string },
  ctx: z.RefinementCtx
) {
  const needsWhatsApp =
    data.preferred_contact_method === "whatsapp" ||
    data.preferred_contact_method === "both";
  const raw = (data.contact_phone || "").trim();
  const digits = raw.replace(/\D/g, "");
  if (needsWhatsApp && digits.length < 10) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["contact_phone"],
      message: "Ingresa un número de WhatsApp de al menos 10 dígitos",
    });
    return;
  }
  if (raw && (!/^[0-9+\s()-]+$/.test(raw) || digits.length < 10)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["contact_phone"],
      message: "Formato de teléfono no válido",
    });
  }
}

// Step 4: Contacto y Publicación
export const step4Schema = step4BaseSchema.superRefine(validateContactPhone);

// Complete Form Schema
export const vacancyWizardSchema = z
  .object({
    ...step1Schema.shape,
    ...step2Schema.shape,
    ...step3Schema.shape,
    ...step4BaseSchema.shape,
  })
  .superRefine((data, ctx) => {
    if (data.salary_min != null && data.salary_max != null && data.salary_max < data.salary_min) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["salary_max"],
        message: "El sueldo máximo debe ser mayor o igual al mínimo",
      });
    }
    validateContactPhone(data, ctx);
  });

export type VacancyWizardValues = z.infer<typeof vacancyWizardSchema>;

export const DEFAULT_WIZARD_VALUES: VacancyWizardValues = {
  title: "",
  category: "",
  employment_type: "Tiempo Completo",
  shift_schedule: "Matutino",
  positions_available: 1,
  location: "Mérida, Yucatán",
  zone: "Centro Mérida",
  salary_min: null,
  salary_max: null,
  payment_frequency: "quincenal",
  contract_type: "Indeterminado",
  benefits: [],
  description: "",
  experience_required: "Sin experiencia previa",
  education_level: "Indistinto",
  skills: [],
  contact_phone: "",
  contact_email: "",
  preferred_contact_method: "whatsapp",
  is_active: true,
};
