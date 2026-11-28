# Plan de correcciones Semana 2 — K'anPro

- **Repo:** privado `BrianPech/kanpro`, rama `dev`
- **HEAD:** `30d51123` — "chore(release): enable week 2 rollout for incidents and leaves and update module checklist", 2026-11-20T23:42:11Z
- **Fuente:** prueba del Preview del 20 nov 2026 (veredicto NO LISTA: 4 bloqueantes, 8 mayores, 4 menores) — `test-semana2-preview-reporte-2026-11-20.md`
- **Reglas de negocio:** respuesta de Felipe — `respuesta-felipe-reglas-incidencias-nomina.md`
- **Fecha del plan:** 21 nov 2026

## 0. Estado de partida: nada corregido todavía

HEAD de dev **es** el commit probado (`30d51123`). Cero commits nuevos desde la prueba: ninguno de los 4 bloqueantes, 8 mayores ni 4 menores está corregido.

**Método y límite:** re-revisión solo lectura con tres agentes en paralelo (uno por grupo de hallazgos). El MCP de GitHub devolvió HTTP 429 durante la revisión de UI: el agente de mayores/menores solo pudo leer 5 archivos completos y dejó M1, M2, M3, M4, M8, m2 y m3 parciales o sin verificar. Los otros dos agentes recuperaron cuota con pausas y completaron su parte. Lo no verificado por el 429 se cubre en la **Fase 0** antes de corregir.

## 1. Diagnóstico por hallazgo

### B1 — BLOQUEANTE. El selector de empleado muestra el UUID

**Evidencia.** `src/components/ui/select.tsx`: el `Select` ya no es Radix, es Base UI (`@base-ui/react/select`). La doc oficial de Base UI dice que `<Select.Value>` renderiza por defecto el `value` crudo; solo muestra la etiqueta si se pasa `items` al `Root` o una función como `children` de `Select.Value`.

- `src/modules/company/components/incidents/new-incident-modal.tsx:219-233`: `<SelectValue placeholder="Selecciona un empleado..." />` pelado (línea 226), sin `items` ni children. El `value` es `emp.id` (UUID), así que el campo cerrado muestra el UUID. La lista sí muestra nombres porque los `SelectItem` renderizan `emp.fullName`.
- `src/modules/company/components/leaves/vacation-request-modal.tsx:178-191`: idéntico (línea 184).

**Prueba de que es el `SelectValue` y no los datos:** en los mismos modales, los demás selects sí pasan la etiqueta explícita y funcionan (severidad `new-incident-modal.tsx:289`, categoría `:316`, tipo de solicitud `vacation-request-modal.tsx:210`). El roster sí trae el nombre (`incidents/page.tsx` mapea `full_name`, `company-dossier.ts` idem).

**Causa raíz:** migración a Base UI sin adaptar el patrón Radix (con Radix, `SelectValue` leía el texto del `SelectItem` coincidente).

**Fix:** en ambos modales, pasar la etiqueta explícita con el patrón ya usado en el mismo archivo, p. ej. `<SelectValue>{(value) => employees.find((e) => e.id === value)?.fullName ?? value}</SelectValue>`, o `items={employees.map((e) => ({ value: e.id, label: e.fullName }))}` en el `Select` raíz. Auditar el mismo patrón pelado en otros selectores de empleado (`evaluations/evaluation-form-modal.tsx`, `evaluations/nom035-survey-modal.tsx`, `attendance/mobile-checkin-sheet.tsx`) — misma clase de bug, fuera del alcance estricto de B1.

**Test:** test de componente nuevo para ambos modales (roster `[Ana, Luis]`): el trigger cerrado muestra `"Ana"` y no contiene el UUID; tras elegir, `selectedEmployeeId` sigue siendo el UUID (el valor persistido no cambia). No hay cobertura existente de ese render; `07-company-incidents-leaves.test.ts` cubre servicios, no modales.

### B2 — BLOQUEANTE. El Expediente 360 no refleja las vacaciones aprobadas

**Evidencia.** `src/modules/company/services/company-dossier.ts` — `getEmployeeDossierById` nunca consulta `company_leaves`:

```ts
vacationBalance: {
  hireDate,
  yearsOfService: seniority.yearsOfService,
  totalDaysAccruedLFT: seniority.currentYearEntitlement,
  daysTaken: 0,               // fijo
  daysPendingApproval: 0,     // fijo
  daysAvailable: seniority.currentYearEntitlement,  // = devengado, sin restar nada
  ...
},
vacationRequests: [],          // siempre vacío
```

`company_leaves` aparece en ese archivo solo dentro de `getCompanyVacationRequests` (~línea 465), que sí la lee bien. Consumidores: `employee-dossier-modal.tsx:1041-1090` (pestaña Vacaciones LFT) y `employee-dossier-view.tsx:544-581` (vista de `employees/[id]`), que además repite los ceros en su fallback local (`employee-dossier-modal.tsx:252-262`).

**La fórmula correcta ya existe en el repo** — `src/modules/candidate/services/candidate-leaves.ts:234-277` (por eso el portal del candidato sí decía 11): `daysTaken = Σ total_working_days` con `status='aprobada'`; `daysAvailable = max(derecho − tomados − pendientes)`.

**Causa raíz:** el dossier construye el balance con valores fijos/placeholder y nunca lee `company_leaves`.

**Fix:** en `getEmployeeDossierById`, tras resolver `emp`/`targetCandId`, consultar `company_leaves` por `employee_id = emp.id` (y `candidate_id = targetCandId` como respaldo, igual que `getCompanyVacationRequests`), reutilizando su mapeo a `VacationRequest` y la fórmula de `candidate-leaves.ts`: `daysTaken` (aprobadas, `request_type='vacaciones'`), `daysPendingApproval` (`pendiente`/`visto_bueno`), `daysAvailable = max(0, derecho − tomados − pendientes)`, `vacationRequests` ordenada por fecha. Corregir también el fallback del modal (o eliminar el duplicado y reutilizar el balance del servicio). Verificar además que `createCompanyLeaveAction` valide saldo en servidor (el modal calcula `availableDaysBalance = lftDays` sin restar aprobadas en cliente).

**Test:** nuevo `src/tests/company/14-dossier-vacation-balance.test.ts` (o ampliar `07`): empleada con derecho 14 y una `company_leaves` aprobada de 3 días (07–09 dic 2026) → `daysTaken === 3`, `daysAvailable === 11`, `vacationRequests.length === 1`; caso pendiente → `daysPendingApproval` y saldo reducido; sin solicitudes → `0 / 14 / []`. Más test de render de `EmployeeDossierView`: no aparece "Sin solicitudes de vacaciones" cuando hay una aprobada. No hay ningún test que cubra `getEmployeeDossierById` hoy.

### B3 — BLOQUEANTE. La regla "3 retardos = 1 falta" no tiene UI ni efecto visible

**Dónde vive hoy la regla.** `src/modules/company/strategies/incident-payroll-impact.strategy.ts`:

```ts
export const DEFAULT_PAYROLL_IMPACT_CONFIG: PayrollImpactConfig = {
  delaysPerAbsence: 3, recognitionBonusDays: 1, };
// DelayAccumulationImpact: Math.floor(count / this.delaysPerAbsence) días de deducción
```

Config por empresa **sí existe en BD, pero mínima**: migración `20261120230100_incidents_employee_response_evidence_payroll_config.sql` añade `company_profiles.payroll_impact_config jsonb` (forma `{"delaysPerAbsence": 3, "recognitionBonusDays": 1}`; NULL = default). `parsePayrollImpactConfig()` cae al default ante cualquier valor inválido o ausente.

**La nómina sí lee incidencias** — `src/modules/company/services/company-payroll.ts` (`getCompanyPayrollData`): línea 81 selecciona `payroll_impact_config`, 130 lo parsea, 176 filtra incidencias elegibles, 183 calcula el impacto, 185 suma `absenceEquivalents` a las faltas, 212-213 suma la deducción. **Pero:**

1. **No hay dónde verlo.** `src/modules/company/components/incidents-view.tsx`: 0 menciones de `impacto|nómina|payroll|descuento` — no existe panel "Impacto en Nómina". En Configuración tampoco (`settings-view.tsx`, `company-settings-dialog.tsx`, `actions/settings.ts`, `services/company-settings.ts`: 0 menciones de `payroll_impact_config`) y **no existe ninguna server action para actualizarlo** (a diferencia de la aprobación de vacaciones, que sí tiene `updateCompanyLeaveApprovalModeAction`). En el tipo `PayrollEmployeeItem` (`types/payroll.ts`) no hay ningún campo de impacto por incidencias; `payroll-view.tsx` solo agrega todo en una línea (`-{emp.unjustifiedAbsences} Falta (-${emp.absenceDeductions})`, ~línea 630). Los $100 por retardo de asistencia (`delayDeductions = lateArrivals * 100`, línea 214) ni siquiera se desglosan por empleado.
2. **Deduplicación silenciosa que puede anular la conversión.** `filterPayrollEligibleIncidents()` exige `status === "aprobado"` (o reconocimiento `"resuelto"`) **y** descarta la incidencia si existe un registro de asistencia con misma categoría y fecha (`!attendanceKeys.has(...)`). Si los 3 retardos también quedaron marcados en el checador (asistencia `status: "retardo"`), las incidencias se excluyen: no hay conversión a falta, solo $100 × 3 y pérdida del bono de puntualidad. Si solo existen como incidencias, la conversión sí ocurre en los números (1 falta equivalente, `daysWorked = 14`) pero sigue siendo invisible por el punto 1.
3. **El conteo no es configurable en nada más.** Ventana = la quincena de nómina en curso (`listByPeriod` con `getFortnightPeriodInfo`, `incidents.repository.ts:206-229`); no hay arrastre entre periodos ni reinicio configurable.

**Qué falta de las reglas de Felipe (verificado ausente):** búsqueda de `tolerancia|por aclarar|séptimo|reinicio|company_policies` en el código: 0 resultados. No existe tabla `company_policies`.

- **Tolerancia en minutos:** no existe; el retardo llega ya clasificado desde asistencia/checador.
- **Conversión:** solo `delaysPerAbsence` (3), siempre 1 día completo. Sin opción de medio día.
- **Periodo de reinicio:** solo la quincena implícita; sin semanal/catorcenal/mensual configurable.
- **Alcance por puesto/turno/sucursal:** el jsonb es uno solo por empresa, sin campos de alcance.
- **Estado "por aclarar" + ventana de justificante:** `IncidentStatus = "pendiente" | "en_revision" | "aprobado" | "rechazado" | "resuelto"` (`types/incidents.ts`). Existe respuesta del trabajador (`notified_at` / `acknowledged_at` / `employee_statement` vía RPC `employee_respond_to_incident`), pero sin estado `por_aclarar`, sin fecha límite y sin transición automática a injustificada.
- **Séptimo día configurable:** fijo y oculto en `src/modules/company/utils/payroll-calculator.ts:140-145` (`dailySalary * 1.1666 * absences`). Sin toggle completo vs. proporcional.
- **Doble cobro del retardo:** hoy el retardo cobra por dos vías — $100 por asistencia + conversión por incidencia. Falta una sola fuente de verdad.

**Fix (modelo + UI):**
- Ampliar `PayrollImpactConfig` + migración de `payroll_impact_config`: `delaysPerAbsence`, `delayDeductionDays` (1 | 0.5), `toleranceMinutes`, `resetPeriod` (`semanal|catorcenal|quincenal|mensual`), `seventhDayMode` (`completo|proporcional|ninguno`), `clarificationWindowDays`, `scope` (puestos/turnos/sucursales). `parsePayrollImpactConfig` valida cada campo con default.
- `calculateAbsenceDeduction` recibe el modo de séptimo día en vez del 1.1666 fijo; el $100 fijo de `delayDeductions` sale de la config o se elimina en favor de una sola fuente de verdad.
- Estado `por_aclarar` en `IncidentStatus` + fecha límite de justificante + transición automática a injustificada al vencer.
- **Pantalla "Reglas de mi empresa" en Configuración** (diseño objetivo): presets LFT / Flexible / Estricta + vigencia, con server action `updatePayrollImpactConfigAction`. Edita `payroll_impact_config` y `leave_approval_config` (ver M6) desde un solo lugar.
- Panel "Impacto en Nómina" en `incidents-view.tsx` (retardos acumulados en el periodo, faltas equivalentes, estado) y desglose en `payroll-view.tsx` ("3 retardos → 1 falta (−$X)"), agregando los campos a `PayrollEmployeeItem`; mostrar cuándo una incidencia fue absorbida por asistencia en vez de descartarla en silencio.

**Test:** `DelayAccumulationImpact`: 2 retardos → 0, 3 → 1, 5 → 1, 6 → 2; `parsePayrollImpactConfig`: NULL/inválido → default, parcial → mezcla; `filterPayrollEligibleIncidents`: mismo día en asistencia → excluida, distinto día → incluida, `pendiente` → excluida; integración `getCompanyPayrollData` con 3 retardos `"aprobado"` solo-incidencia → `absenceEquivalents=1`, `daysWorked=14`, deducción = diario × 1.1666; y con los mismos 3 también en asistencia → documentar el comportamiento esperado (hoy: sin conversión); test de UI de que la fila de nómina muestra la línea de conversión.

### B4 — BLOQUEANTE. Prima vacacional estimada $1,283 en vez de $2,566.67

**Corrección al diagnóstico del reporte.** Los días están bien (14); **lo que está mal es el salario diario.** Vista: `candidate-leaves-view.tsx:241-256` solo renderiza `balance.vacationPremiumEstimatedAmount`. Cálculo: `candidate-leaves.ts:231-232` (`monthlySalary = base_salary_monthly`, `premium = calculateVacationPremium(monthlySalary, lft.totalDaysAccrued)`). Fórmula: `vacation-calculator.ts:153-171` (`dailySalary = monthly/30`, `premium = dailySalary × safeDays × safeRate`, `safeRate ≥ 0.25`).

`calculateVacationPremium` divide entre 30 asumiendo que `base_salary_monthly` es mensual, pero el registro guarda en esa columna el monto **del periodo** (ver M5): para la empleada quincenal, `base_salary_monthly = 11,000`, así que `dailySalary = 11,000/30 = 366.67` en vez de `11,000/15 = 733.33`. Aritmética exacta del valor observado: `366.67 × 14 × 25% = $1,283.33`. El valor correcto: `733.33 × 14 × 25% = $2,566.67`. La lectura "7 días × $733.33" es aritméticamente equivalente pero **no es lo que hace el código**: `lft.totalDaysAccrued` es 14 y `getDaysForYear()` jamás devuelve 7 (tabla: 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32). Único llamador de `calculateVacationPremium` en el repo: este servicio.

**Fix:** no tocar los días; corregir el salario. Crear un helper único `monthlyEquivalentSalary(amount, paymentFrequency)` (o pasar el salario diario ya calculado con `calculateDailySalary` de `src/lib/formatters.ts`, que sí divide por los días del periodo: quincenal 15, catorcenal 14, semanal 7, mensual 30) y usarlo en `candidate-leaves.ts:231-232` y en `calculateVacationPremium` (que debería recibir `dailySalary` o salario mensual real, no el monto del periodo). A largo plazo, normalizar `base_salary_monthly` en captura (ver M5) y migrar filas existentes. Aclarar en la vista si "Est." es sobre derecho anual o días disfrutados (el texto actual dice "sobre los días de vacaciones disfrutados", pero el número es del derecho anual). Detalle secundario: la prima se estima sobre el derecho anual completo, no sobre lo devengado a la fecha.

**Test:** `calculateVacationPremium` con salario diario explícito; test de `getCandidateLeavesData` con empleado quincenal $11,000, 14 días → `vacationPremiumEstimatedAmount = 2,566.67` (regresión del $1,283); mismo con mensual $22,000 → mismo resultado; test de que la prima usa `totalDaysAccrued` y no `daysAvailable`.

### M5 — MAYOR. "Salario Bruto Mensual $11,000" (quincenal) y 12 días con 0 días de antigüedad

**Etiqueta de salario.** Vista: `employee-dossier-view.tsx:205` (tarjeta superior) y `:369` (pestaña Laboral): etiqueta fija `"Salario Bruto Mensual"`, valor `dossier.baseSalaryMonthly`. Dato: `company-dossier.ts:325,364` (`baseSalaryMonthly = Number(emp?.base_salary_monthly) || 0`, sin conversión por frecuencia). El SDI de la misma vista sí usa `calculateDailySalary(baseSalaryMonthly, paymentFrequency)` (`:326-329`), así que el SDI es correcto mientras la etiqueta mensual es falsa.

**Captura (causa raíz).** `register-employee-modal.tsx:280-281` guarda el monto tecleado tal cual: `base_salary_monthly: numericSalary, payment_frequency: paymentFrequency` (default `"quincenal"`, `:97-98`). El formulario muestra el preview diario con `calculateDailySalary(numericSalary, paymentFrequency)` y opciones "Quincenal (÷ 15 días) / Semanal (÷ 7) / Mensual (÷ 30)" — la UI le dice al usuario que teclea el monto **del periodo**, pero lo persiste en una columna de nombre mensual. El esquema (`schemas/employee.schema.ts:40,45`) acepta ambos campos sin normalizar.

**Consecuencia en cadena (ver §2):** nómina (`company-payroll.ts:175-176`, `baseSalaryPeriod = monthlySalary/2` para quincenal) pagaría $5,500/quincena en vez de $11,000. Es la misma causa de B4.

**Días LFT con 0 antigüedad.** `vacation-calculator.ts`, `calculateLFTVacationDays`: `completedYears = years` (0 para Carlos), `currentWorkingYear = completedYears + 1` (1), `currentYearEntitlement = getVacationDaysForYear(1)` (12), `totalDaysAccrued = currentYearEntitlement` (12). `LftVacationPolicy.getDaysForYear(0)` devuelve 0 (`vacation-policy.strategy.ts`), pero **nunca se le pasa 0** por el `+1`: el "año en curso" se presenta como derecho ya devengado. El fallback de fecha inválida también devuelve 12 (~líneas 50-60). El expediente muestra `totalDaysAccruedLFT = seniority.currentYearEntitlement` (`company-dossier.ts:380`), `daysAvailable` = el mismo valor (`:383`, con `daysTaken: 0` y `daysPendingApproval: 0` hardcodeados en `:381-382`), y la etiqueta `Año {yearsOfService + 1} de servicio` (`employee-dossier-view.tsx:535`). El portal del candidato usa el mismo cálculo (`candidate-leaves.ts:229,264-266`). Según Art. 76 LFT, los 12 días corresponden al **primer año cumplido**; durante el año 1 lo devengado es proporcional (1 día por mes trabajado; 0 días el día de ingreso). `getCompanyVacationRequests` promedia con el mismo `totalDaysAccrued` (`company-dossier.ts:608-614`, default 12.0).

**Fix:** separar `currentYearEntitlement` (derecho anual: 12) de `totalDaysAccrued` (devengado proporcional: `monthsOfService` días en año 1, derecho completo solo al cumplir el año; 0 días con 0 meses). El fallback de fecha inválida debe devolver 0, no 12. El expediente debe mostrar ambos valores y `daysAvailable` debe restar días tomados/pendientes reales (hoy hardcodeados a 0 en el dossier — ver B2). Etiqueta de salario dinámica: "Salario Bruto {Quincenal|Semanal|Mensual}" o mostrar el equivalente mensual.

**Test:** `calculateLFTVacationDays` con fecha de ingreso = hoy → `totalDaysAccrued 0`, `currentYearEntitlement 12`; 6 meses → 6; 12 meses → 12; fecha inválida → 0; tabla `getDaysForYear` 0 → 0, 1 → 12, 2 → 14; test de registro: quincenal $11,000 → `base_salary_monthly` 22,000 (o etiqueta correcta según la semántica elegida, ver §3); test de dossier: etiqueta muestra "Quincenal $11,000" o "Mensual $22,000", no "Mensual $11,000".

### M6 — MAYOR. Aprobación de vacaciones en 1 paso por defecto

**Dónde vive el default.** `src/modules/company/strategies/leave-approval.strategy.ts`: `resolveLeaveApprovalStrategy(mode?)` devuelve `TwoStepApproval` solo si `mode === "two_step"`, si no `SingleStepApproval`. Config: migración `20261120230500_company_leaves_policies_and_approval_config.sql` añade `company_profiles.leave_approval_config jsonb` (`{"approvalMode": "single_step" | "two_step"}`, NULL = `single_step`). Doble default: `parseLeaveApprovalMode` (`company-leaves.ts:53-61`) devuelve `"single_step"` para cualquier cosa que no sea exactamente `"two_step"`; `resolveApprovalMode` (`:76-92`) ante error devuelve `"single_step"`; la página (`leaves/page.tsx`) obtiene el modo vía `getCompanyVacationRequests` (`company-dossier.ts:431,449-463`): `let approvalMode = "single_step"`; la vista (`company-leaves-view.tsx:100,105`) defaultea `initialApprovalMode = "single_step"`.

**El cambio manual sí existe, pero fuera de Configuración:** `company-leaves-view.tsx:295-312` tiene un `Select` "Flujo 1 paso (RH directo) / Flujo 2 pasos (Vo.Bo. Líder → RH)" en el header de Vacaciones, con `handleModeChange` (`:141-157`) → `updateCompanyLeaveApprovalModeAction` (`actions/leaves.ts:123-145`), que persiste `{ approvalMode: mode }`. Toda empresa con config NULL opera en 1 paso; no hay default por empresa en onboarding ni en Configuración.

**Fix:** decisión de producto (ver §3): si se quiere 2 pasos por defecto, cambiar `resolveLeaveApprovalStrategy`, `parseLeaveApprovalMode`, el inicializador de `company-dossier.ts:431` y el default de la vista, más backfill/migración para empresas existentes; si se mantiene 1 paso, exponer el ajuste en Configuración / "Reglas de mi empresa" y en onboarding, con el estado actual visible. En cualquier caso, mover o duplicar el control en Configuración y dejar constancia del cambio (quién/cuándo). Detalle menor: en `respondToLeaveRequest` (`company-leaves.ts:106-116`) con modo `single_step` y sin `actor` no se carga la solicitud existente antes de decidir — revisar si ese atajo es intencional.

**Test:** `resolveLeaveApprovalStrategy(undefined|null|"single_step"|"two_step"|"otro")`; `parseLeaveApprovalMode(null|{}|{approvalMode:"two_step"}|{approvalMode:"invalido"})`; `CompanyLeavesService.respondToLeaveRequest` en ambos modos: líder no puede decidir en 1 paso; RH no puede aprobar sin `visto_bueno` en 2 pasos; rechazo del líder en 2 pasos es final; `updateCompanyLeaveApprovalModeAction` persiste y `resolveApprovalMode` lo lee en la siguiente decisión; test de la vista: el select refleja el modo guardado y no `single_step` por defecto cuando la empresa tiene `two_step`.

### M7 — MAYOR. El colaborador dado de baja pierde "Mis Incidencias"

**Cadena completa.** `src/modules/auth/services/dashboard-session.ts:75-92`: el `plan` solo es "Empleado" si hay fila activa (`company_employees` con `status='active'`; el valor de baja es `"terminated"`). Si no hay fila activa, `plan` queda en `"Candidato"`. `src/app/(dashboard)/dashboard/candidate/layout.tsx`: `isEmployee = plan.startsWith("Empleado")`. `src/modules/candidate/components/navigation/candidate-sidebar.tsx`: "Mis Incidencias" solo existe en `employeeJobNav` (líneas 60-64); `candidateSecondaryNav` no lo incluye. Móvil igual: `candidate-bottom-nav-drawer.tsx:114,207` solo en `employeeCategories`.

**Detalle preciso:** tras la baja **solo** se pierde "Mis Incidencias" — Contratos, Vacaciones y Documentos sobreviven porque `candidateSecondaryNav` sí los incluye. Es una omisión en esa lista, no un cambio de portal completo. **La ruta NO está bloqueada:** `dashboard/candidate/incidents/page.tsx` solo redirige a `/login` si no hay usuario; `CandidateIncidentsService.listMyIncidents()` no filtra por estatus (limitado solo por la RLS *"Employees can view own labor incidents"*). La URL directa funciona tras la baja; solo desaparecen los enlaces.

**Causa raíz:** el menú se decide con un booleano `isEmployee` que en realidad significa "empleado **activo**".

**Fix (requiere decisión de producto, ver §3):** distinguir "alguna vez empleado" de "empleado activo". En `getDashboardSession` devolver además `hasEmploymentHistory` (existe fila en `company_employees` para `employee_id = user.id` sin filtro de estatus, o con `status IN ('active','terminated')`), pasarlo por `candidate/layout.tsx` y, en `candidate-sidebar.tsx` y `candidate-bottom-nav-drawer.tsx`, incluir "Mis Incidencias" en `candidateSecondaryNav` / `candidateCategories` cuando `hasEmploymentHistory` sea true (no para candidatos que nunca fueron empleados). Mantener `isEmployee` para lo operativo (Mi Turno, registrar descargo, etc.). Alternativa mínima: añadir "Mis Incidencias" a ambas listas sin condición (simple, pero lo muestra también a candidatos sin historial). **Verificar antes de cerrar:** que la política RLS *"Employees can view own labor incidents"* no exija a su vez `status='active'` (no se leyó la migración de esa política); si lo exige, la página quedaría vacía tras la baja aunque se restaure el enlace, y habría que ajustar la política para lectura histórica propia.

**Test:** unit de `getDashboardSession` con fila `terminated` → refleja ex-empleado (y con `active` sigue "Empleado • X"); componente: `CandidateSidebar` y `CandidateBottomNavDrawer` con ex-empleado → contienen "Mis Incidencias"; con candidato sin historial → no lo contienen; E2E: dar de baja → entrar como ese usuario → el enlace está → `/dashboard/candidate/incidents` lista su historial.

### M1 — MAYOR. Sin redirección tras el éxito (parcialmente verificado)

**Evidencia.** `src/modules/auth/hooks/use-company-register-form.ts` (108 líneas, íntegro): el paso de credenciales **sí** redirige — sin sesión, `router.push("/verify-email?email=...")`; con sesión, `toast` + `router.push("/onboarding")` + `router.refresh()`. El síntoma reportado no es "falta el push" en este paso. Hipótesis no confirmadas: (a) `/onboarding` está protegida y el middleware redirige de vuelta al registro porque la cookie de sesión aún no es legible al momento del push; (b) el flujo probado usó otro formulario.

**No verificado por el 429:** redirección del **registro de candidato** (`src/modules/auth/hooks/use-candidate-register-form.ts` — `candidate-register-form.tsx:30,67-69` solo delega `handleSubmit(onSubmit)`) y fin del onboarding / creación de empresa (`src/modules/company/components/wizard/create-company-wizard.tsx`).

**Fix:** en `create-company-wizard.tsx` y `use-candidate-register-form.ts`, verificar que tras éxito haya `router.push(...)` + `router.refresh()` (o `redirect` en server action) y que la redirección no dependa de leer la sesión inmediatamente (esperar a que la cookie exista o usar `window.location.href` como fallback). **Test:** E2E de registro de empresa y candidato con assert de cambio de URL; unitario del hook con router mockeado: `push` llamado con `/onboarding` tras sesión exitosa.

### M2 — MAYOR. Historial de vacaciones no se actualiza tras enviar (parcialmente verificado)

**Evidencia.** `src/modules/candidate/components/leaves/candidate-leaves-view.tsx`: el contador sale de los datos iniciales (`Historial de Solicitudes ({requests.length})`, L298), nunca de estado local; el refresco **sí** está cableado (`<CandidateLeaveRequestModal … onSuccess={() => { router.refresh(); }} />`, L470-472); el botón manual hace lo mismo (`handleRefresh`, L66-70). La vista renderiza `initialData` (prop del Server Component) y no tiene estado local ni re-fetch propio.

**Causa raíz probable (no localizada):** dentro de `src/modules/candidate/components/leaves/candidate-leave-request-modal.tsx` (no descargado por el 429): o no invoca `onSuccess` tras crear, o lo invoca antes de que el `await` de la server action confirme el insert, o la action no hace `revalidatePath` de la página y `router.refresh()` re-sirve datos cacheados.

**Fix:** en el modal, llamar `onSuccess()` solo después del `await` exitoso de la creación (y cerrar el modal después); en la action de creación, `revalidatePath` de la ruta de vacaciones. Alternativa robusta: la vista mantiene `requests` en estado local y hace prepend optimista + `router.refresh()`. **Test:** mock de la action + assert de que `router.refresh` se llama tras éxito y el contador pasa de (0) a (1) sin pulsar "Actualizar"; test de regresión del modal: `onSuccess` no se llama si la creación falla.

### M3 — MAYOR. Date picker de nacimiento no actualiza la etiqueta (no localizado)

**Evidencia.** `src/modules/auth/components/candidate-register-form.tsx:86-95`: el formulario cablea bien el valor (`FormDateField` con `value={birthDateValue}` = `watch("birthDate")`, `onChange` con `setValue(..., { shouldValidate: true })`). El valor sí se guarda (coherente con el reporte), así que el bug vive **dentro de `FormDateField`** (`@/components/form`, no descargado por el 429).

**Causa raíz probable:** en `FormDateField` la etiqueta se deriva de un estado interno inicializado una sola vez (o de un `useMemo` sin `value` en dependencias, o de un formateo que espera `string` y recibe `Date`), por lo que el `onChange` actualiza el form pero no re-renderiza la etiqueta.

**Fix:** en `FormDateField`, derivar la etiqueta directamente de la prop `value` en cada render (sin estado interno para el label) y formatear con la misma utilidad que el resto de la app. **Test:** unitario del componente: render con `value=undefined` → placeholder; simular selección de 1998-11-15 → etiqueta "15 de noviembre de 1998"; E2E del registro de candidato.

### M4 — MAYOR. Espacios perdidos por concatenación (parcialmente verificado)

**Evidencia.** El diálogo de registro de empleado **no** explica "qa-week2deberá": en `register-employee-modal.tsx` los dos únicos puntos sospechosos están bien espaciados en fuente (L391-392 `ya forma parte de{" "}`, L411-412 `deberá cambiar la` en la misma línea, L356-357 `` ` en ${companyName}` `` / `` ` a ${companyName}` ``). El único `deberá` del archivo es L411 y lleva espacio, así que esa instancia vive en otro componente (toast/flujo de invitación del padre, no descargado).

**No localizadas (429):** "denominadaqa-week2" (plantilla del contrato), "enCancún" y "el área deAlimentos", "Sobreqa-week2" (ficha de vacante). Patrón clásico de JSX: texto y expresión separados por salto de línea, donde JSX elimina el espacio (`denominada\n{companyName}` → "denominadaqa-week2"); también template literals del tipo `` `Sobre${companyName}` ``.

**Fix:** en cada sitio, usar `{" "}` explícito o interpolar con espacio dentro del literal (`` `denominada ${companyName}` ``, `` `Sobre ${companyName}` ``, `` `en ${city}` ``, `` `el área de ${department}` ``, `` `${firstName} deberá…` ``). **Test:** snapshot/unit por componente con `companyName="qa-week2"`, ciudad "Cancún" y área "Alimentos", assert de que el texto renderizado contiene los espacios; añadir un lint/grep de CI que busque `}${` sin espacio en JSX de esos módulos.

### M8 — MAYOR. Lista 0/0 al cargar + contacto ficticio + ubicación Mérida (no verificado)

Rutas confirmadas por búsqueda, contenido no recuperado por el 429: estado de carga / contadores y flujo de borrado en `src/modules/company/components/vacancies-manager.tsx` (página `src/app/(dashboard)/dashboard/company/vacancies/page.tsx`); banner Modo Express / `localStorage` en `vacancy-wizard-container.tsx` (ver m2); valores por defecto del formulario de vacante (contacto `999 000 0123` / `talento@empresa.com`): buscar en el wizard o en `src/modules/company/data/vacancy-presets.ts`; ubicación por defecto Mérida en descubrimiento de candidato: buscar el default de ciudad/ubicación en el módulo de candidato (`discovery`).

**Fix (a confirmar en código):** no inicializar contadores en 0 visible — mostrar skeleton/`isLoading` hasta que la carga resuelva; eliminar los placeholders ficticios de contacto o marcarlos como `placeholder` (no `defaultValue`) y validarlos como obligatorios; la ubicación por defecto debe venir del perfil del candidato o de geolocalización, nunca de una ciudad fija. **Test:** render de la lista con carga pendiente → no muestra "0 totales"; submit del wizard sin tocar contacto → error de validación, no valores ficticios guardados; descubrimiento sin ubicación en perfil → no asume Mérida.

### m1 — MENOR. "Sin áreas creadas" colapsado aunque hay un área (confirmado)

**Evidencia.** `src/modules/company/components/employees/register-employee-modal.tsx`: L116-129, la lista se carga asíncrona al abrir, sin estado de carga y con fallo silencioso (`getCompanyDepartmentsAction().then(...)`, sin `.catch`; si `!res.success`, queda `[]`). L625-633: el placeholder se deriva del estado todavía vacío (`availableDepartments.length === 0 ? "Sin áreas creadas (puedes crear una arriba)" : "Selecciona un área"`). L647-655: el desplegable sí renderiza las áreas una vez cargadas.

**Causa raíz:** el placeholder se calcula sobre el estado inicial `[]` antes de que resuelva la action; al abrir, el trigger muestra "Sin áreas creadas" y solo tras la resolución cambia. Sin `isLoading`, el texto de "vacío" y el de "cargando" son el mismo.

**Fix:** añadir `isLoadingDepartments` (true al abrir, false al resolver/rechazar) y placeholder `"Cargando áreas…"` mientras carga; mostrar "Sin áreas creadas" solo tras carga completa con 0; añadir `.catch` + toast. **Test:** unitario con la action mockeada con delay: al abrir → "Cargando áreas…"; resuelta con 1 área → "Selecciona un área" y el item visible; resuelta con 0 → "Sin áreas creadas"; rechazo → toast de error y no "Sin áreas creadas".

### m2 — MENOR. Banner "Borrador previo" / Modo Express (no verificado)

El banner y su lógica de `localStorage` viven en `src/modules/company/components/wizard/vacancy-wizard-container.tsx` (confirmado por `search_code`: "Borrador previo" tiene hit ahí), no descargado por el 429. **Verificar al retomarlo:** qué clave de `localStorage` lee/escribe, si publicar limpia la clave (explicaría que desaparezca tras publicar), y si Modo Express es una rama independiente del wizard o solo un atajo que reutiliza el mismo borrador. **Test:** visita 1 con borrador guardado → banner visible; publicar → clave limpiada y banner ausente en visita 2; flujo Express completo de principio a fin sin pasar por el wizard estándar.

### m3 — MENOR. Diálogo de eliminar vacante queda abierto tras confirmar (no verificado)

El flujo de borrado vive en `src/modules/company/components/vacancies-manager.tsx` (no descargado por el 429). **Verificar al retomarlo:** si tras el `await` del borrado se llama a cerrar el diálogo (`setDeleteDialogOpen(false)` / `onOpenChange(false)`) o solo se muestra el toast y se refresca la lista; el síntoma (se cierra al refrescar) apunta a que falta el cierre explícito o a que el cierre está condicionado a un estado que no cambia. **Test:** confirmar borrado → assert de diálogo cerrado y vacante ausente de la lista sin refrescar manualmente.

### m4 — MENOR. "Año 2 de servicio" con 1 año de antigüedad (confirmado en el expediente)

**Evidencia.** `src/modules/company/components/dossier/employee-dossier-view.tsx:535`: `` `Año ${dossier.vacationBalance.yearsOfService + 1} de servicio` `` en la tarjeta "Días de Vacaciones por Ley (LFT)" (L532: `{dossier.vacationBalance.totalDaysAccruedLFT} días`). El `+ 1` es el sospechoso: si `yearsOfService` son años completos (floor), con 1 año cumplido muestra "Año 2". Indicio a favor de que el `+1` es el bug: si `totalDaysAccruedLFT` muestra 12 días (año 1 LFT) junto a "Año 2", ambas cifras se contradicen en la misma tarjeta. La definición de `yearsOfService` está en el servicio de cálculo de vacaciones (no descargado por el 429), así que no se pudo confirmar si es 0-based ("año en curso") o años completos.

**En el diálogo de registro:** búsqueda de "Año/de servicio/yearsOfService/vacation/LFT" en `register-employee-modal.tsx` no encontró ningún texto de años de servicio (solo el comentario L688 "Fecha de ingreso (antigüedad LFT)" y la ayuda L706). La instancia del diálogo debe vivir en otro componente (p. ej. vista previa del resumen o componente padre) — no localizada.

**Fix:** quitar el `+ 1` si `yearsOfService` son años completos (o documentar la semántica "año en curso" si fuera 0-based y ajustar `totalDaysAccruedLFT` en consecuencia para que ambas cifras coincidan). Este fix queda ligado al de M5 (devengado proporcional): con la separación `currentYearEntitlement` / `totalDaysAccrued`, la etiqueta debe decir el año en curso real. **Test:** fixture `hireDate` = hace exactamente 1 año → "Año 1 de servicio" y 12 días LFT; casos borde: 11 meses → "Año 1"; 2 años exactos → "Año 2" y 14 días. Localizar también la instancia del diálogo de registro (buscar `"Año ${"` en el resto del módulo de empresa).

## 2. Hallazgo transversal: `base_salary_monthly` no es mensual

Es la causa raíz común de B4 y M5, y afecta a la nómina entera:

- **Captura** (`register-employee-modal.tsx:280-281`) guarda el monto tecleado tal cual en `base_salary_monthly`, con `payment_frequency` aparte (default quincenal). La UI le dice al usuario que teclea el monto **del periodo**.
- **Consumidores que dividen entre 30** (asumen mensual): `calculateVacationPremium` (B4), `calculateAbsenceDeduction` (`payroll-calculator.ts`), `baseSalaryPeriod = monthlySalary/2` en nómina (`company-payroll.ts:175-176` — para quincenal pagaría $5,500/quincena en vez de $11,000), ISR/IMSS. Todos calculan **a la mitad** para empleados quincenales.
- **Único consumidor correcto:** `calculateDailySalary` (`formatters.ts:332-339`, `getPeriodDays`: quincenal 15, catorcenal 14, semanal 7, mensual 30), que sí respeta la frecuencia — por eso el SDI del expediente es correcto.

**Decisión (ver §3):** normalizar a equivalente mensual en captura (`quincenal×2`, `semanal×30/7`, `catorcenal×30/14`) antes de persistir + migración de datos para filas existentes (recomendado), o mantener el monto de periodo y convertir con un helper único en cada consumidor. Cualquier corrección puntual de B4 o M5 sin resolver esto dejará el resto de los cálculos a la mitad.

## 3. Decisiones de producto (para Brian, antes o durante la corrección)

1. **Semántica del salario (B4/M5).** Recomendado: normalizar a mensual en captura + migración de datos. Alternativa: mantener monto de periodo y convertir en cada consumidor. Sin esta decisión no se puede cerrar B4 ni M5.
2. **Default de aprobación de vacaciones (M6).** ¿2 pasos por defecto o se mantiene 1 paso? Si es 2 pasos, cambiar los 4 defaults + backfill. En cualquier caso, exponer el control en Configuración / "Reglas de mi empresa" y en onboarding.
3. **Ex-empleado y "Mis Incidencias" (M7).** ¿El colaborador dado de baja conserva acceso de solo lectura a su historial de incidencias? Recomendado: sí, vía `hasEmploymentHistory` (no para candidatos que nunca fueron empleados). Verificar antes la RLS *"Employees can view own labor incidents"*.
4. **Séptimo día por defecto (B3).** Recomendado: mantener proporcional (1.1666) como default y exponer completo/proporcional/ninguno en "Reglas de mi empresa".
5. **Doble cobro del retardo (B3).** ¿El retardo se cobra por asistencia ($100) o por conversión de incidencia (3 → 1 falta)? Recomendado: una sola fuente de verdad — la conversión por incidencia según la config; el $100 fijo sale o se vuelve configurable.

## 4. Orden de corrección

### Fase 0 — Re-verificar lo no verificado por el 429 (lectura, sin código todavía)
Archivos a releer cuando se recupere la cuota: `src/modules/auth/hooks/use-candidate-register-form.ts`, `src/modules/company/components/wizard/create-company-wizard.tsx`, `src/modules/candidate/components/leaves/candidate-leave-request-modal.tsx`, el archivo de `FormDateField` (`@/components/form`), la plantilla del contrato, la ficha de vacante, `src/modules/company/components/vacancies-manager.tsx`, `src/modules/company/components/wizard/vacancy-wizard-container.tsx`, el servicio de balance de vacaciones (definición de `yearsOfService`), y la migración de la RLS *"Employees can view own labor incidents"*. Confirmar o corregir el diagnóstico de M1, M2, M3, M4, M8, m2, m3 y m4 (diálogo).

### Fase 1 — Bloqueantes (en este orden)
1. **B1** — etiqueta explícita en `SelectValue` en `new-incident-modal.tsx:226` y `vacation-request-modal.tsx:184` + auditoría de otros selectores de empleado. Test de componente en ambos modales.
2. **B2** — `getEmployeeDossierById` lee `company_leaves` (tomados/pendientes/disponibles + lista) + corregir el fallback del modal + verificar validación de saldo en servidor en `createCompanyLeaveAction`. Test `14-dossier-vacation-balance.test.ts`.
3. **B4 + M5 (semántica salarial)** — decidir (§3.1), aplicar el helper único o la normalización + migración de datos, corregir la prima (`candidate-leaves.ts:231-232`, `calculateVacationPremium`), la etiqueta del expediente (dinámica por frecuencia) y el devengado proporcional (`calculateLFTVacationDays`: separar `currentYearEntitlement` de `totalDaysAccrued`; fallback de fecha inválida → 0). Tests de regresión ($2,566.67) y de LFT proporcional (0/6/12 meses).
4. **B3 (el más grande)** — ampliar `PayrollImpactConfig` + migración (tolerancia, conversión 1 | 0.5 día, reinicio, alcance, séptimo día, ventana de aclaración); estado `por_aclarar` + transición automática; eliminar el doble cobro ($100 fijo); **pantalla "Reglas de mi empresa"** en Configuración con presets LFT/Flexible/Estricta + vigencia y server action `updatePayrollImpactConfigAction`; panel "Impacto en Nómina" en `incidents-view.tsx` + desglose en `payroll-view.tsx` (campos nuevos en `PayrollEmployeeItem`); mostrar incidencias absorbidas por asistencia. Tests de estrategia, de parseo, de filtrado y de integración en `getCompanyPayrollData`.

### Fase 2 — Mayores
- **M6** — aplicar la decisión (§3.2): cambiar defaults si es 2 pasos, o exponer el control en "Reglas de mi empresa" + onboarding; revisar el atajo de `respondToLeaveRequest` sin `actor`.
- **M7** — aplicar la decisión (§3.3): `hasEmploymentHistory` en `getDashboardSession` + incluir el enlace en `candidateSecondaryNav` y `candidateCategories` (sidebar y drawer); verificar RLS antes.
- **M1** — redirección tras éxito en registro de candidato y fin de onboarding (según Fase 0).
- **M2** — `onSuccess` tras el `await` + `revalidatePath` en la action (según Fase 0).
- **M3** — etiqueta de `FormDateField` derivada de `value` en cada render (según Fase 0).
- **M4** — `{" "}` / interpolación con espacio en plantilla del contrato, ficha de vacante y flujo de invitación (según Fase 0) + grep de CI.
- **M8** — skeleton en lista de vacantes, contacto sin valores ficticios (placeholder + obligatorio), ubicación por defecto desde perfil/geolocalización (según Fase 0).

### Fase 3 — Menores
- **m1** — `isLoadingDepartments` + placeholder "Cargando áreas…" + `.catch` + toast.
- **m4** — quitar el `+ 1` (ligado a M5) + localizar la instancia del diálogo.
- **m2** — limpiar la clave de `localStorage` al publicar; verificar si Express es rama independiente (según Fase 0).
- **m3** — cierre explícito del diálogo tras el `await` del borrado (según Fase 0).

### Fase 4 — Verificación (local + re-prueba en Preview)
1. `pnpm test:unit`, `pnpm exec tsc --noEmit`, `pnpm build` en verde tras cada fase.
2. Smoke local de cada flujo corregido.
3. Re-prueba en Preview contra staging con Fase 2 activa (mismo protocolo que la prueba del 20 nov: Partes 0, 1 y 2, datos `qa-semana2c-`, limpieza al final), con assertions explícitas por bloqueante:
   - B1: el trigger cerrado del selector muestra "Ana", no el UUID.
   - B2: expediente con solicitud aprobada de 3 días → Disfrutados 3, Saldo 11, 1 solicitud listada.
   - B3: panel "Impacto en Nómina" muestra "3 retardos → 1 falta (−$X)"; la regla es editable en "Reglas de mi empresa"; el cambio de tolerancia/conversión se refleja en pre-nómina.
   - B4: prima estimada $2,566.67 para 14 días a $733.33 diarios.
   - M5: etiqueta "Quincenal $11,000" (o "Mensual $22,000" según la decisión) y 0 días devengados con 0 días de antigüedad.
   - M6/M7/M1/M2/M3/M4/M8/m1–m4: re-probar cada repro del reporte del 20 nov.

## 5. Límites de esta revisión

- Verificación estática (lectura de código); los números de tests/build del reporte del 20 nov no se re-corrieron.
- Lo listado en la Fase 0 quedó sin verificar por el HTTP 429 del MCP de GitHub (el agente de UI solo leyó 5 archivos completos).
- Sin acceso a la base de datos: el `base_salary_monthly` de la empleada de prueba se infiere del código de captura + la aritmética exacta ($1,283.33), no de una consulta.
- No se leyó la migración de la RLS *"Employees can view own labor incidents"* (relevante para M7).
- No se verificó si `createCompanyLeaveAction` valida saldo en servidor (relevante para B2).
