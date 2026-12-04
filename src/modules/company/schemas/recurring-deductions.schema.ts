import { z } from "zod";

export const recurringDeductionTypeEnum = z.enum([
  "fonacot",
  "prestamo_empresa",
  "pension_alimenticia",
  "otro",
]);

export const recurringCalculationModeEnum = z.enum([
  "fixed_amount",
  "percentage_gross",
  "percentage_net",
]);

export const DEFAULT_SAT_CODE_BY_DEDUCTION_TYPE: Record<
  z.infer<typeof recurringDeductionTypeEnum>,
  string
> = {
  fonacot: "011", // Pago de abonos para cubrir préstamos otorgados por el FONACOT
  pension_alimenticia: "007", // Pensión alimenticia
  prestamo_empresa: "004", // Otros (préstamo interno / adeudo)
  otro: "004",
};

export const createRecurringDeductionSchema = z.object({
  employeeId: z.string().uuid("Colaborador inválido"),
  deductionType: recurringDeductionTypeEnum,
  satDeductionCode: z
    .string()
    .trim()
    .regex(/^\d{3}$/, "La clave SAT debe tener 3 dígitos (ej. 011, 004, 007)")
    .optional(),
  referenceNumber: z.string().trim().max(64).optional().nullable(),
  description: z.string().trim().min(2, "Ingresa una descripción").max(160),
  calculationMode: recurringCalculationModeEnum,
  amountOrRate: z.number().positive("El monto o porcentaje debe ser mayor a 0"),
  totalAmount: z.number().positive("El monto total debe ser mayor a 0").optional().nullable(),
  remainingBalance: z
    .number()
    .nonnegative("El saldo restante no puede ser negativo")
    .optional()
    .nullable(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de inicio inválida (YYYY-MM-DD)")
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha de fin inválida (YYYY-MM-DD)")
    .optional()
    .nullable(),
});

export const toggleRecurringDeductionSchema = z.object({
  deductionId: z.string().uuid("Identificador de descuento inválido"),
  isActive: z.boolean(),
});

export const deleteRecurringDeductionSchema = z.object({
  deductionId: z.string().uuid("Identificador de descuento inválido"),
});

export const listEmployeeRecurringDeductionsSchema = z.object({
  employeeId: z.string().uuid("Colaborador inválido"),
});

export type RecurringDeductionType = z.infer<typeof recurringDeductionTypeEnum>;
export type RecurringCalculationMode = z.infer<typeof recurringCalculationModeEnum>;
export type CreateRecurringDeductionInput = z.infer<typeof createRecurringDeductionSchema>;
