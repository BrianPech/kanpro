import { z } from "zod";
import { MexicanRFC, MexicanCURP, MexicanNSS } from "../utils/mexican-identifiers";

const uuidSchema = z
  .string()
  .uuid({ message: "El identificador debe ser un UUID válido." });

export const companyEmployeeSchema = z.object({
  full_name: z
    .string()
    .min(3, "El nombre completo debe tener al menos 3 caracteres.")
    .max(120, "El nombre no puede exceder 120 caracteres."),
  job_title: z
    .string()
    .min(2, "El puesto de trabajo es requerido.")
    .max(100, "El puesto no puede exceder 100 caracteres."),
  department: z.string().optional().default("Operaciones"),
  employee_code: z.string().optional().nullable(),
  phone: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || val.trim().length >= 10, {
      message: "Ingresa un número telefónico válido (al menos 10 dígitos).",
    }),
  email: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
      message: "Ingresa un correo electrónico válido.",
    }),
  hire_date: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "La fecha de ingreso debe tener formato YYYY-MM-DD.",
    }),
  base_salary_monthly: z
    .number()
    .positive("El salario debe ser un número positivo.")
    .optional()
    .nullable(),
  payment_frequency: z.enum(["semanal", "catorcenal", "quincenal", "mensual"]).default("quincenal"),
  work_schedule: z.string().optional().nullable(),
  rfc: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || MexicanRFC.isValid(val), {
      message: "El RFC no cumple con el formato oficial del SAT (12 o 13 caracteres alfanuméricos válidos).",
    }),
  curp: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || MexicanCURP.isValid(val), {
      message: "La CURP no cumple con el formato oficial de RENAPO (18 caracteres alfanuméricos).",
    }),
  nss: z
    .string()
    .optional()
    .nullable()
    .refine((val) => !val || MexicanNSS.isValid(val), {
      message: "El NSS debe contener exactamente 11 dígitos numéricos.",
    }),
  fiscal_zip: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{5}$/.test(val), {
      message: "El código postal fiscal debe tener exactamente 5 dígitos.",
    }),
  sat_state_code: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .nullable()
    .refine((val) => !val || /^[A-Z]{3}$/.test(val), {
      message: "La clave SAT de entidad federativa debe tener 3 letras (ej. ROO, CMX).",
    }),
  sat_contract_type: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{2}$/.test(val), {
      message: "La clave SAT de tipo de contrato debe tener 2 dígitos.",
    }),
  sat_regime_type: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{2}$/.test(val), {
      message: "La clave SAT de tipo de régimen debe tener 2 dígitos.",
    }),
  sat_workday_type: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{2}$/.test(val), {
      message: "La clave SAT de tipo de jornada debe tener 2 dígitos.",
    }),
  sat_risk_class: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || ["1", "2", "3", "4", "5"].includes(val), {
      message: "La clase de riesgo IMSS debe ser un valor entre 1 y 5.",
    }),
  sat_bank_code: z
    .string()
    .trim()
    .optional()
    .nullable()
    .refine((val) => !val || /^\d{3}$/.test(val), {
      message: "La clave SAT de banco debe tener 3 dígitos.",
    }),
  is_unionized: z.boolean().optional(),
  sbc_daily: z.number().nonnegative("El SBC diario no puede ser negativo.").optional().nullable(),
  notes: z.string().optional().nullable(),
});

export type CompanyEmployeeFormValues = z.infer<typeof companyEmployeeSchema>;

export const terminateEmployeeSchema = z.object({
  employeeId: uuidSchema,
  reason: z
    .string()
    .min(3, "El motivo de la baja es requerido (mínimo 3 caracteres).")
    .max(500, "El motivo no puede exceder 500 caracteres."),
  notes: z.string().max(1000, "Las notas no pueden exceder 1000 caracteres.").optional().nullable(),
});

export type TerminateEmployeeInput = z.infer<typeof terminateEmployeeSchema>;

export const reactivateEmployeeSchema = z.object({
  employeeId: uuidSchema,
});

export type ReactivateEmployeeInput = z.infer<typeof reactivateEmployeeSchema>;

export const updateEmployeeStartDateSchema = z.object({
  employeeId: uuidSchema,
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de inicio debe tener formato YYYY-MM-DD."),
});

export type UpdateEmployeeStartDateInput = z.infer<typeof updateEmployeeStartDateSchema>;

export const hireCandidateSchema = z.object({
  applicationId: uuidSchema,
  candidateId: uuidSchema,
  jobTitle: z
    .string()
    .min(2, "El puesto de trabajo es requerido.")
    .max(120, "El puesto no puede exceder 120 caracteres."),
  department: z
    .string()
    .min(2, "El departamento es requerido.")
    .max(100, "El departamento no puede exceder 100 caracteres.")
    .default("Operaciones"),
  templateType: z.string().default("indeterminado"),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de ingreso debe tener formato YYYY-MM-DD."),
  salary: z
    .number()
    .positive("El salario debe ser un número positivo."),
  paymentFrequency: z.string().optional().default("quincenal"),
  contractFolio: z.string().optional().nullable(),
  signatureData: z.string().optional().nullable(),
  documentHash: z.string().optional().nullable(),
});

export type HireCandidateInput = z.infer<typeof hireCandidateSchema>;

export const registerDirectEmployeeSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(3, "El nombre completo debe tener al menos 3 caracteres.")
      .max(120, "El nombre no puede exceder 120 caracteres."),
    email: z
      .string()
      .trim()
      .email("Ingresa un correo electrónico válido.")
      .toLowerCase(),
    password: z
      .string()
      .min(8, "La contraseña debe tener al menos 8 caracteres."),
    confirm_password: z
      .string()
      .min(1, "Debes confirmar la contraseña."),
    force_password_change: z
      .boolean()
      .default(true),
    job_title: z
      .string()
      .trim()
      .max(100, "El puesto no puede exceder 100 caracteres.")
      .optional()
      .nullable(),
    base_salary_monthly: z
      .number()
      .positive("El sueldo debe ser un número positivo.")
      .optional()
      .nullable(),
    payment_frequency: z
      .enum(["semanal", "catorcenal", "quincenal", "mensual"])
      .optional(),
    department: z
      .string()
      .trim()
      .max(80, "El departamento no puede exceder 80 caracteres.")
      .optional()
      .nullable(),
    hire_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de ingreso debe tener formato YYYY-MM-DD.")
      .optional(),
    rfc: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .nullable()
      .refine((val) => !val || MexicanRFC.isValid(val), {
        message: "El RFC no cumple con el formato oficial del SAT (12 o 13 caracteres).",
      }),
    curp: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .nullable()
      .refine((val) => !val || MexicanCURP.isValid(val), {
        message: "La CURP no cumple con el formato oficial de RENAPO (18 caracteres).",
      }),
    nss: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine((val) => !val || MexicanNSS.isValid(val), {
        message: "El NSS debe contener exactamente 11 dígitos numéricos.",
      }),
    fiscal_zip: z
      .string()
      .trim()
      .optional()
      .nullable()
      .refine((val) => !val || /^\d{5}$/.test(val), {
        message: "El código postal fiscal debe tener 5 dígitos.",
      }),
    sat_state_code: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .nullable()
      .refine((val) => !val || /^[A-Z]{3}$/.test(val), {
        message: "La clave SAT de entidad federativa debe tener 3 letras.",
      }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Las contraseñas no coinciden.",
    path: ["confirm_password"],
  });

export type RegisterDirectEmployeeValues = z.infer<typeof registerDirectEmployeeSchema>;

export const updateEmployeeSchema = companyEmployeeSchema.partial().extend({
  department: z.string().trim().max(80, "El área no puede exceder 80 caracteres.").nullable().optional(),
  job_title: z.string().trim().min(2, "El puesto debe tener al menos 2 caracteres.").max(100).optional(),
  base_salary_monthly: z.number().nonnegative("El sueldo no puede ser negativo.").nullable().optional(),
});

export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;

export const assignEmployeeDepartmentSchema = z.object({
  employeeId: z.string().min(1, "El identificador del empleado es requerido."),
  department: z
    .string()
    .trim()
    .max(80, "El área no puede exceder 80 caracteres.")
    .nullable()
    .optional(),
});

export type AssignEmployeeDepartmentValues = z.infer<
  typeof assignEmployeeDepartmentSchema
>;
