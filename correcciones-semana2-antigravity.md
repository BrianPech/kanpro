# Semana 2 K'anPro: correcciones de la prueba del Preview (4 bloqueantes, 8 mayores, 4 menores) — tarea para Antigravity

## Contexto
- Proyecto: K'anPro, repo BrianPech/kanpro, rama dev, HEAD `30d51123` ("chore(release): enable week 2 rollout for incidents and leaves and update module checklist", 20 nov 2026).
- La prueba del Preview del 20 nov 2026 dio veredicto **NO LISTA**: 4 bloqueantes, 8 mayores y 4 menores. Reporte completo en `workspace/goals/k-anpro-vision-and-mission-draft/files/test-semana2-preview-reporte-2026-11-20.md` — léelo íntegro antes de tocar código.
- El plan de correcciones con el diagnóstico en código está en `workspace/goals/k-anpro-vision-and-mission-draft/files/correcciones-semana2-plan.md` — léelo íntegro; es la referencia de archivos, líneas y causas raíz.
- Reglas de negocio por empresa (Felipe): `workspace/goals/k-anpro-vision-and-mission-draft/files/respuesta-felipe-reglas-incidencias-nomina.md` — léelo íntegro: tolerancia en minutos, conversión de retardos, periodo de reinicio, alcance por puesto/turno/sucursal, estado "por aclarar" con ventana para justificante, séptimo día configurable, captura de incapacidad IMSS (folio, días, ramo), periodicidad y fecha de corte, bonos configurables.
- Esta tarea es para CORREGIR con código, no solo planear.

## Reglas
- Trabajo solo en local y en la rama dev. Nunca main, nunca kanpro.mx ni la base de producción.
- Incremental y sin big-bang: cada fase con tests en verde antes y después (`pnpm test:unit`, `pnpm exec tsc --noEmit`, `pnpm build`). No fusionar nada.
- No cambiar comportamiento donde solo se mueve código, salvo donde el hallazgo lo exige (ver cada punto).
- La corrección de zona horaria y el motor de nómina estilo Nominax van por carriles separados: no los toques, pero todo código nuevo debe usar la constante de zona de negocio (America/Cancun), nunca `America/Mexico_City` literal ni `new Date()` local.
- Datos de prueba marcados QA (`qa-semana2c-`) y eliminarlos al terminar.

## Decisiones de Brian (confirmar antes de la Fase 1.3 y la Fase 2; si no están confirmadas, usa los defaults recomendados y deja constancia)
1. **Semántica del salario (B4/M5).** Recomendado: normalizar a equivalente mensual en captura (`quincenal×2`, `semanal×30/7`, `catorcenal×30/14`) antes de persistir + migración de datos para filas existentes. Alternativa: mantener el monto de periodo y convertir con un helper único en cada consumidor.
2. **Default de aprobación de vacaciones (M6).** Recomendado: mantener 1 paso por defecto, pero exponer el control en "Reglas de mi empresa" y en onboarding. Si Brian decide 2 pasos por defecto, cambiar los 4 defaults + backfill.
3. **Ex-empleado y "Mis Incidencias" (M7).** Recomendado: el colaborador dado de baja conserva acceso de solo lectura a su historial (vía `hasEmploymentHistory`); verificar la RLS *"Employees can view own labor incidents"* antes de cerrar.
4. **Séptimo día por defecto (B3).** Mantener proporcional (1.1666) como default y exponer completo/proporcional/ninguno.
5. **Doble cobro del retardo (B3).** Una sola fuente de verdad: la conversión por incidencia según la config; el $100 fijo sale o se vuelve configurable.

## Parte 0 — Re-verificar lo no verificado (lectura, sin código todavía)
La re-revisión que originó el plan se topó con HTTP 429 del MCP de GitHub y dejó estos puntos sin verificar en código. Relee estos archivos y confirma o corrige el diagnóstico del plan antes de corregir: `src/modules/auth/hooks/use-candidate-register-form.ts`, `src/modules/company/components/wizard/create-company-wizard.tsx`, `src/modules/candidate/components/leaves/candidate-leave-request-modal.tsx`, el archivo de `FormDateField` (`@/components/form`), la plantilla del contrato, la ficha de vacante, `src/modules/company/components/vacancies-manager.tsx`, `src/modules/company/components/wizard/vacancy-wizard-container.tsx`, el servicio de balance de vacaciones (definición de `yearsOfService`), y la migración de la RLS *"Employees can view own labor incidents"*. Afecta a M1, M2, M3, M4, M8, m2, m3 y m4 (diálogo).

## Parte 1 — Bloqueantes (en este orden)
1. **B1 — selector de empleado muestra el UUID.** Causa: el `Select` es Base UI y `SelectValue` sin `items` ni función children renderiza el `value` crudo. Pasar la etiqueta explícita con el patrón ya usado en esos archivos: `src/modules/company/components/incidents/new-incident-modal.tsx:226` y `src/modules/company/components/leaves/vacation-request-modal.tsx:184`. Auditar el mismo patrón pelado en otros selectores de empleado (`evaluations/evaluation-form-modal.tsx`, `evaluations/nom035-survey-modal.tsx`, `attendance/mobile-checkin-sheet.tsx`). Test de componente en ambos modales: el trigger cerrado muestra "Ana", no el UUID; el valor persistido sigue siendo el UUID.
2. **B2 — Expediente 360 no refleja las vacaciones aprobadas.** Causa: `getEmployeeDossierById` (`src/modules/company/services/company-dossier.ts`) nunca consulta `company_leaves` (`daysTaken: 0`, `daysPendingApproval: 0`, `vacationRequests: []` fijos). Consultar `company_leaves` por `employee_id` (y `candidate_id` como respaldo, igual que `getCompanyVacationRequests`) y aplicar la fórmula de `src/modules/candidate/services/candidate-leaves.ts:234-277` (tomados de aprobadas, pendientes de `pendiente`/`visto_bueno`, disponible = derecho − tomados − pendientes). Corregir también el fallback de `employee-dossier-modal.tsx:252-262` y verificar que `createCompanyLeaveAction` valide saldo en servidor. Test nuevo `src/tests/company/14-dossier-vacation-balance.test.ts`: derecho 14 + aprobada de 3 días → tomados 3, disponible 11, 1 solicitud listada.
3. **B4 + M5 — semántica salarial (transversal).** Causa: `base_salary_monthly` guarda el monto del periodo, no un mensual; todos los consumidores que dividen entre 30 calculan a la mitad para quincenales (prima $1,283 en vez de $2,566.67; nómina pagaría $5,500 en vez de $11,000). Según la decisión 1: normalizar en captura + migración de datos, o helper único `monthlyEquivalentSalary(amount, paymentFrequency)` (o `calculateDailySalary` de `formatters.ts`) en `candidate-leaves.ts:231-232` y `calculateVacationPremium`. Etiqueta del expediente dinámica por frecuencia ("Salario Bruto {Quincenal|Semanal|Mensual}" o equivalente mensual). Separar `currentYearEntitlement` (derecho anual) de `totalDaysAccrued` (devengado proporcional: 0 días al ingresar, 1 por mes en año 1); fallback de fecha inválida → 0, no 12. Tests: prima con quincenal $11,000 y 14 días → $2,566.67 (regresión del $1,283); LFT proporcional (hoy → 0, 6 meses → 6, 12 meses → 12); registro quincenal $11,000 → mensual $22,000 (o etiqueta correcta según la decisión).
4. **B3 — regla 3 retardos = 1 falta sin UI ni configuración (el más grande).** Hoy existe `PayrollImpactConfig` con `delaysPerAbsence: 3` y `company_profiles.payroll_impact_config` jsonb (migración `20261120230100`), pero no hay panel, no hay ajuste en Configuración y no hay server action para actualizarlo. La nómina sí lee incidencias (`company-payroll.ts`), pero el impacto es invisible y `filterPayrollEligibleIncidents` descarta en silencio las incidencias que también están en asistencia.
   - Ampliar `PayrollImpactConfig` + migración: `delaysPerAbsence`, `delayDeductionDays` (1 | 0.5), `toleranceMinutes`, `resetPeriod` (`semanal|catorcenal|quincenal|mensual`), `seventhDayMode` (`completo|proporcional|ninguno`), `clarificationWindowDays`, `scope` (puestos/turnos/sucursales). `parsePayrollImpactConfig` valida cada campo con default.
   - `calculateAbsenceDeduction` recibe el modo de séptimo día en vez del 1.1666 fijo; resolver el doble cobro del retardo según la decisión 5.
   - Estado `por_aclarar` en `IncidentStatus` + fecha límite de justificante + transición automática a injustificada al vencer.
   - **Pantalla "Reglas de mi empresa" en Configuración** (diseño objetivo): presets LFT / Flexible / Estricta + vigencia, con server action `updatePayrollImpactConfigAction`. Edita `payroll_impact_config` y `leave_approval_config` (ver M6) desde un solo lugar.
   - Panel "Impacto en Nómina" en `incidents-view.tsx` (retardos acumulados en el periodo, faltas equivalentes, estado) y desglose en `payroll-view.tsx` ("3 retardos → 1 falta (−$X)"), agregando los campos a `PayrollEmployeeItem`; mostrar cuándo una incidencia fue absorbida por asistencia.
   - Tests: `DelayAccumulationImpact` (2 → 0, 3 → 1, 5 → 1, 6 → 2); `parsePayrollImpactConfig` (NULL/inválido → default, parcial → mezcla); `filterPayrollEligibleIncidents` (mismo día en asistencia → excluida, distinto día → incluida, `pendiente` → excluida); integración `getCompanyPayrollData` con 3 retardos `"aprobado"` solo-incidencia → `absenceEquivalents=1`, `daysWorked=14`; test de UI de la línea de conversión en la fila de nómina.

## Parte 2 — Mayores
- **M6** — aplicar la decisión 2: cambiar los 4 defaults si es 2 pasos (`resolveLeaveApprovalStrategy`, `parseLeaveApprovalMode`, `company-dossier.ts:431`, default de la vista) + backfill; o exponer el control en "Reglas de mi empresa" + onboarding. Revisar el atajo de `respondToLeaveRequest` (`company-leaves.ts:106-116`) sin `actor` en modo 1 paso.
- **M7** — aplicar la decisión 3: `hasEmploymentHistory` en `getDashboardSession` + incluir "Mis Incidencias" en `candidateSecondaryNav` y `candidateCategories` (sidebar y drawer); verificar la RLS antes de cerrar.
- **M1** — redirección tras éxito en registro de candidato (`use-candidate-register-form.ts`) y fin de onboarding (`create-company-wizard.tsx`), según la Parte 0. El registro de empresa ya hace `router.push("/onboarding")`.
- **M2** — `onSuccess()` solo después del `await` exitoso en `candidate-leave-request-modal.tsx` + `revalidatePath` en la action de creación (según la Parte 0). La vista ya cablea `onSuccess → router.refresh()`.
- **M3** — etiqueta de `FormDateField` derivada de la prop `value` en cada render (según la Parte 0).
- **M4** — `{" "}` explícito o interpolación con espacio en plantilla del contrato, ficha de vacante y flujo de invitación (según la Parte 0) + grep de CI que busque `}${` sin espacio en JSX de esos módulos.
- **M8** — skeleton en la lista de vacantes (no inicializar contadores en 0 visible), contacto sin valores ficticios (placeholder, no `defaultValue`, y obligatorio), ubicación por defecto desde el perfil del candidato o geolocalización, nunca una ciudad fija (según la Parte 0).

## Parte 3 — Menores
- **m1** — `isLoadingDepartments` en `register-employee-modal.tsx` + placeholder "Cargando áreas…" mientras carga; "Sin áreas creadas" solo tras carga completa con 0; añadir `.catch` + toast.
- **m4** — quitar el `+ 1` de `employee-dossier-view.tsx:535` (ligado a M5) + localizar la instancia del diálogo de registro (buscar `"Año ${"` en el módulo de empresa).
- **m2** — limpiar la clave de `localStorage` al publicar; verificar si Express es rama independiente (según la Parte 0).
- **m3** — cierre explícito del diálogo tras el `await` del borrado en `vacancies-manager.tsx` (según la Parte 0).

## Parte 4 — Verificación en Preview (staging, Fase 2 activa)
- Con las correcciones verificadas en local, re-probar en el Preview contra staging con el mismo protocolo de la prueba del 20 nov (Partes 0, 1 y 2, datos `qa-semana2c-`, limpieza al final), con assertions explícitas por bloqueante: B1 el trigger muestra "Ana", no el UUID; B2 expediente con aprobada de 3 días → Disfrutados 3, Saldo 11, 1 solicitud listada; B3 panel "Impacto en Nómina" muestra "3 retardos → 1 falta (−$X)" y la regla es editable en "Reglas de mi empresa"; B4 prima estimada $2,566.67 para 14 días a $733.33 diarios; M5 etiqueta correcta y 0 días devengados con 0 días de antigüedad; M6/M7/M1/M2/M3/M4/M8/m1–m4 con los repros del reporte del 20 nov.
- No toques producción ni main.

## Entregable
- Código en la rama dev + resumen en el chat con qué se cambió (archivos) y el resultado de la verificación de cada parte.
- Actualiza `docs/TODO_COMPANY_MODULE.md` para Incidencias y Vacaciones con lo que quedó hecho y lo que sigue pendiente, si algo queda.
- No fusionar nada: la fusión la decide Brian después.
