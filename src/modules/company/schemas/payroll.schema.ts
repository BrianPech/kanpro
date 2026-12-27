import { z } from "zod";

export const periodTypeEnum = z.enum(["semanal", "quincenal", "mensual"]);

export const adjustBonusesSchema = z.object({
  employeeId: z.string().min(1, "El ID del colaborador es obligatorio"),
  punctualityBonus: z.number().nonnegative("El bono de puntualidad no puede ser negativo"),
  attendanceBonus: z.number().nonnegative("El bono de asistencia no puede ser negativo"),
  performanceBonus: z.number().nonnegative("El bono de desempeño no puede ser negativo"),
  overtimeHours: z
    .number()
    .nonnegative("Las horas extra no pueden ser negativas")
    .max(120, "Las horas extra no pueden exceder 120 por periodo")
    .optional(),
  unjustifiedAbsences: z
    .number()
    .nonnegative("Las faltas no pueden ser negativas")
    .max(31, "Las faltas no pueden exceder 31 días")
    .optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)")
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)")
    .optional(),
  periodType: periodTypeEnum.optional(),
});

export const payrollEmployeeItemSchema = z.object({
  employeeId: z.string().min(1, "ID de colaborador requerido"),
  employeeName: z.string().min(1, "Nombre de colaborador requerido"),
  jobTitle: z.string(),
  department: z.string(),
  baseSalaryPeriod: z.number().nonnegative(),
  daysWorked: z.number().nonnegative(),
  overtimeHours: z.number().nonnegative(),
  overtimePay: z.number().nonnegative(),
  punctualityBonus: z.number().nonnegative(),
  attendanceBonus: z.number().nonnegative(),
  performanceBonus: z.number().nonnegative(),
  unjustifiedAbsences: z.number().nonnegative(),
  absenceDeductions: z.number().nonnegative(),
  lateArrivals: z.number().int().nonnegative(),
  delayDeductions: z.number().nonnegative(),
  imssDeduction: z.number().nonnegative(),
  isrEstimated: z.number().nonnegative(),
  infonavitDeduction: z.number().nonnegative().optional(),
  recurringDeductionsTotal: z.number().nonnegative().optional(),
  totalPerceptions: z.number().nonnegative(),
  totalDeductions: z.number().nonnegative(),
  netPayEstimated: z.number().nonnegative(),
  bankAccount: z
    .object({
      bankName: z.string().optional().nullable(),
      clabe: z.string().optional().nullable(),
    })
    .optional()
    .nullable(),
  hasValidBankDetails: z.boolean().optional(),
});

export const fiscalParametersVersionSchema = z.object({
  periodDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  uma_diaria: z.string().min(1),
  salario_minimo_general: z.string().min(1),
  subsidio_empleo_mensual: z.string().min(1),
  isr_brackets: z.record(z.string(), z.string()),
});

export const dispersePayrollPeriodSchema = z.object({
  periodName: z.string().min(1).optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  payoutDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)")
    .optional(),
  periodType: periodTypeEnum.optional(),
});

export const dispersePayrollSchema = z.object({
  periodName: z.string().min(1, "El nombre del periodo es obligatorio"),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  payoutDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  periodType: periodTypeEnum.optional(),
  totalGross: z.number().nonnegative("El total bruto no puede ser negativo"),
  totalOvertime: z.number().nonnegative("El total de horas extras no puede ser negativo"),
  totalBonuses: z.number().nonnegative("El total de bonos no puede ser negativo"),
  totalDeductions: z.number().nonnegative("El total de deducciones no puede ser negativo"),
  totalNet: z.number().nonnegative("El total neto no puede ser negativo"),
  fiscalParametersVersion: fiscalParametersVersionSchema.optional().nullable(),
  employees: z.array(payrollEmployeeItemSchema).min(1, "Debe haber al menos un colaborador para dispersar"),
});

export const updateEmployeeBankDetailsSchema = z.object({
  employeeId: z.string().min(1, "El ID del colaborador es obligatorio"),
  bankName: z.string().min(1, "El nombre del banco es obligatorio").max(100),
  clabeAccount: z
    .string()
    .regex(/^\d{18}$/, "La cuenta CLABE debe tener exactamente 18 dígitos numéricos"),
});

export const infonavitDiscountTypeEnum = z.enum(["porcentaje", "cuota_fija", "vsm_uma"]);

export const updateEmployeeInfonavitSchema = z
  .object({
    employeeId: z.string().min(1, "El ID del colaborador es obligatorio"),
    enabled: z.boolean(),
    creditNumber: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "El número de crédito INFONAVIT debe tener 10 dígitos")
      .optional()
      .nullable()
      .or(z.literal("")),
    discountType: infonavitDiscountTypeEnum.optional().nullable(),
    discountValue: z.number().nonnegative("El valor de descuento no puede ser negativo").optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (!data.enabled) return;
    if (!data.discountType) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountType"],
        message: "Selecciona una modalidad de descuento INFONAVIT.",
      });
    }
    if (data.discountValue === undefined || data.discountValue === null || data.discountValue <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "El valor o factor INFONAVIT debe ser mayor a 0.",
      });
    }
    if (data.discountType === "porcentaje" && (data.discountValue ?? 0) > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "El porcentaje INFONAVIT no puede exceder 100%.",
      });
    }
  });

export const closePayrollPeriodSchema = z.object({
  payrollId: z.string().min(1, "El ID de nómina es obligatorio"),
  notes: z.string().max(500, "Las notas no pueden exceder 500 caracteres").optional(),
});

export const stampPayrollPeriodSchema = z.object({
  payrollId: z.string().min(1, "El ID de nómina es obligatorio para timbrado fiscal"),
});

export const stampPayrollItemSchema = z.object({
  itemId: z.string().min(1, "El identificador del recibo es obligatorio"),
});

export const satCancellationReasonEnum = z.enum(["01", "02", "03", "04"]);

export const cancelPayrollItemCfdiSchema = z
  .object({
    itemId: z.string().min(1, "El identificador del recibo es obligatorio"),
    reason: satCancellationReasonEnum,
    replacementUuid: z
      .string()
      .trim()
      .uuid("El Folio Fiscal sustituto debe ser un UUID válido")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.reason === "01" && !data.replacementUuid?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["replacementUuid"],
        message: "El motivo 01 requiere el UUID del CFDI sustituto.",
      });
    }
  });

export const specialRunTypeEnum = z.enum(["aguinaldo", "ptu", "prima_vacacional"]);

export const createSpecialPayrollRunSchema = z.object({
  runType: specialRunTypeEnum,
  periodEndDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  aguinaldoDays: z.number().min(15).max(90).optional(),
  ptuPool: z.number().nonnegative().optional(),
  items: z
    .array(
      z.object({
        employeeId: z.string().min(1),
        employeeName: z.string().min(1),
        jobTitle: z.string(),
        department: z.string(),
        grossAmount: z.number().nonnegative(),
        exemptAmount: z.number().nonnegative(),
        taxableAmount: z.number().nonnegative(),
        bankName: z.string().optional().nullable(),
        clabe: z.string().optional().nullable(),
      })
    )
    .min(1, "Debe haber al menos un colaborador para crear la corrida especial"),
});

export const employeeFiscalMinimalSchema = z.object({
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/, "El RFC del colaborador debe tener 13 caracteres válidos.")
    .refine((val) => val !== "XAXX010101000" && val !== "XEXX010101000", {
      message: "El RFC genérico no es válido para timbrado de nómina.",
    }),
  curp: z
    .string()
    .trim()
    .toUpperCase()
    .length(18, "La CURP del colaborador es obligatoria (18 caracteres)."),
  fiscal_zip: z
    .string()
    .trim()
    .regex(/^\d{5}$/, "El código postal fiscal del colaborador es obligatorio (5 dígitos)."),
  sat_state_code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "La clave SAT de entidad federativa es obligatoria (3 letras, ej. ROO, CMX)."),
});

export const createSettlementPayrollRunSchema = z.object({
  employeeId: z.string().min(1, "ID de colaborador requerido"),
  employeeName: z.string().min(1, "Nombre de colaborador requerido"),
  jobTitle: z.string(),
  department: z.string(),
  reason: z.enum(["renuncia", "mutuo_acuerdo", "despido_injustificado"]),
  terminationDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
  workedYears: z.number().nonnegative(),
  lastMonthlySalary: z.number().positive("El último sueldo mensual debe ser mayor a 0"),
  pendingSalary: z.number().nonnegative(),
  proportionalAguinaldo: z.number().nonnegative(),
  pendingVacations: z.number().nonnegative(),
  vacationPremium: z.number().nonnegative(),
  constitutionalIndemnity: z.number().nonnegative(),
  twentyDaysPerYear: z.number().nonnegative(),
  seniorityPremium: z.number().nonnegative(),
  totalGross: z.number().positive("El total bruto del finiquito/liquidación debe ser mayor a 0"),
  umaDiaria: z.number().positive(),
  bankName: z.string().optional().nullable(),
  clabe: z.string().optional().nullable(),
});

export const accountingAccountsConfigSchema = z.object({
  sueldosAccount: z.string().trim().min(3, "Cuenta de sueldos requerida").max(32),
  overtimeAccount: z.string().trim().min(3, "Cuenta de tiempo extra requerida").max(32),
  bonusesAccount: z.string().trim().min(3, "Cuenta de bonos requerida").max(32),
  isrPayableAccount: z.string().trim().min(3, "Cuenta de ISR por pagar requerida").max(32),
  imssPayableAccount: z.string().trim().min(3, "Cuenta de IMSS por pagar requerida").max(32),
  infonavitPayableAccount: z.string().trim().min(3, "Cuenta de INFONAVIT por pagar requerida").max(32),
  otherDeductionsAccount: z.string().trim().min(3, "Cuenta de FONACOT/otros requerida").max(32),
  bankPayableAccount: z.string().trim().min(3, "Cuenta de bancos requerida").max(32),
});

export type AccountingAccountsConfigInput = z.infer<typeof accountingAccountsConfigSchema>;

export const payrollDownloadFormatSchema = z.enum(["pdf", "xml", "zip"], {
  message: "Formato de descarga inválido (usa 'pdf', 'xml' o 'zip').",
});

export const getPayrollItemDownloadUrlSchema = z.object({
  itemId: z.string().uuid("Identificador de recibo inválido."),
  format: payrollDownloadFormatSchema.default("pdf"),
});

export type GetPayrollItemDownloadUrlInput = z.infer<
  typeof getPayrollItemDownloadUrlSchema
>;

export const sendPayrollItemEmailSchema = z.object({
  itemId: z.string().uuid("Identificador de recibo inválido."),
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) => v === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      { message: "Correo electrónico inválido." }
    ),
});

export type SendPayrollItemEmailInput = z.infer<typeof sendPayrollItemEmailSchema>;

export const annualIsrCalculationSchema = z.object({
  fiscalYear: z.coerce
    .number()
    .int("Ejercicio fiscal inválido.")
    .min(2020, "Ejercicio fiscal inválido.")
    .max(2100, "Ejercicio fiscal inválido."),
});

export type AnnualIsrCalculationInput = z.infer<typeof annualIsrCalculationSchema>;

export const createAnnualIsrPayrollRunSchema = z.object({
  fiscalYear: z.coerce
    .number()
    .int("Ejercicio fiscal inválido.")
    .min(2020, "Ejercicio fiscal inválido.")
    .max(2100, "Ejercicio fiscal inválido."),
  payoutDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha de pago inválido (YYYY-MM-DD).")
    .optional(),
});

export type CreateAnnualIsrPayrollRunInput = z.infer<
  typeof createAnnualIsrPayrollRunSchema
>;

export const payrollReceiptsZipParamSchema = z.object({
  payrollId: z.string().uuid("Identificador de nómina inválido."),
});

export type PayrollReceiptsZipParamInput = z.infer<
  typeof payrollReceiptsZipParamSchema
>;

export type CreateSettlementPayrollRunInput = z.infer<typeof createSettlementPayrollRunSchema>;
export type EmployeeFiscalMinimalInput = z.infer<typeof employeeFiscalMinimalSchema>;
export type AdjustBonusesInput = z.infer<typeof adjustBonusesSchema>;
export type DispersePayrollPeriodInput = z.infer<typeof dispersePayrollPeriodSchema>;
export type DispersePayrollInput = z.infer<typeof dispersePayrollSchema>;
export type UpdateEmployeeBankDetailsInput = z.infer<typeof updateEmployeeBankDetailsSchema>;
export type UpdateEmployeeInfonavitInput = z.infer<typeof updateEmployeeInfonavitSchema>;
export type ClosePayrollPeriodInput = z.infer<typeof closePayrollPeriodSchema>;
export type StampPayrollPeriodInput = z.infer<typeof stampPayrollPeriodSchema>;
export type StampPayrollItemInput = z.infer<typeof stampPayrollItemSchema>;
export type CancelPayrollItemCfdiInput = z.infer<typeof cancelPayrollItemCfdiSchema>;
export type CreateSpecialPayrollRunInput = z.infer<typeof createSpecialPayrollRunSchema>;
