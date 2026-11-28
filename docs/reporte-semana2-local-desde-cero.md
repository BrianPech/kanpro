# Reporte QA Local — K'anPro Semana 2 (Incidencias, Vacaciones y flujos alrededor)

- **Repositorio / Rama / Commit**: `BrianPech/kanpro` · rama `dev` · HEAD `30d51123`
- **Entorno verificado**: Local (`http://localhost:3000`) conectado a Supabase local (`http://127.0.0.1:55321`, PostgreSQL `127.0.0.1:55322`, verificado en pestaña Network).
- **Herramienta**: Playwright MCP con contextos aislados (`empresa`, `candidato`, `empleado-ana`).
- **Fecha de ejecución**: 2026-11-21
- **Alcance**: Solo detección. No se modificó código, no se corrigió nada, no se tocó `main`, staging ni producción. Datos `qa-local-*` eliminados al finalizar.

---

## Veredicto de salida a producción (Semana 2)

> **NO LISTA PARA PRODUCCIÓN (NO-GO).**
>
> Existen **4 bloqueantes** directamente ligados a cálculos legales LFT, integridad del expediente 360 y carga de documentos del candidato, además de **7 errores mayores** que afectan la operación diaria de Incidencias, Vacaciones y Vacantes. En particular:
> 1. La **prima vacacional estimada** se calcula a la **mitad** para sueldos quincenales (`$1,283 MXN` en vez de `$2,566.67 MXN`) por dividir entre 30 en lugar de 15.
> 2. Empleados recién contratados con **0 días de antigüedad** reciben **12 días** de vacaciones LFT y pueden solicitarlos/aprobarlos.
> 3. El **Expediente Digital 360** (`5. Vacaciones LFT`) **no refleja** solicitudes aprobadas, días disfrutados ni saldo descontado (`0 días` disfrutados / `14 días` disponibles / `Sin solicitudes`).
> 4. La **subida de PDFs** (INE y CV) en el dossier del candidato falla con `HTTP 400 Bad Request` contra `storage/v1/object/profile_documents/...`.
> 5. No existe UI de **regla de retardos** ni visibilidad del **impacto en pre-nómina** tras aprobar 3 retardos con "Aplicar Incidencia a Pre-nómina", y los selectores de empleado en Incidencias y Vacaciones muestran el **UUID crudo** en vez del nombre.

---

## Resumen de hallazgos por severidad

| Severidad | Cantidad | IDs |
| --- | :---: | --- |
| **Bloqueante** | 4 | `B-01`, `B-02`, `B-03`, `B-04` |
| **Mayor** | 7 | `M-01`, `M-02`, `M-03`, `M-04`, `M-05`, `M-06`, `M-07` |
| **Menor** | 8 | `m-01` .. `m-08` |

---

## Tabla detallada de errores detectados

### Bloqueantes

| ID | Ruta / Pantalla | Qué se hizo (Repro) | Qué se esperaba | Qué pasó en realidad | Evidencia (valores exactos / capturas) |
| --- | --- | --- | --- | --- | --- |
| **B-01** | `/dashboard/candidate/leaves` (Portal del empleado — Vacaciones) | Se ingresó con `qa-local-Ana` (sueldo quincenal `$11,000 MXN`, salario diario `$733.33 MXN`, ingreso `2025-11-20`, 1 año de antigüedad = `14 días` LFT) y se revisó la tarjeta `PRIMA VACACIONAL (ART. 80 LFT)`. | `14 días × $733.33 × 25% = $2,566.67 MXN`. | Muestra `Est. $1,283 MXN` — exactamente la mitad, porque calcula el diario dividiendo el sueldo quincenal entre `30` (`11000 / 30 = $366.67 × 14 × 0.25 = $1,283.33`) ignorando `salary_frequency = quincenal`. | Valor exacto: `25% mínimo legal• Est. $1,283 MXN`. Captura: `page-2026-11-21T22-26-44-750Z.png`. |
| **B-02** | `/dashboard/company/employees`, `/dashboard/company/employees/[id]`, `/dashboard/company/leaves` | Se registró a `qa-local-Luis` con fecha de ingreso hoy (`2026-11-21`, `0 días` de antigüedad) y se contrató a `qa-local-candidato` con ingreso hoy (`2026-11-21`, `0 días`). Se inspeccionó su saldo en Expediente rápido, Expediente 360 y en el modal `Registrar Vacaciones o Permiso`. | `0 días` devengados / disponibles para un empleado con `0 días` de antigüedad; no debería poder aprobarse un goce de vacaciones LFT con 0 días devengados. | En todas las vistas muestra `12 días` devengados/disponibles (`DEVENGADOS: 12`, `SALDO RESTANTE: 12`, `Derecho LFT del empleado: 12 días LFT`), permitió registrar y aprobar 3 días de Vacaciones LFT para Luis, y alteró el KPI `Saldo LFT Promedio` a `13 días` (`(14+12)/2`). | Luis (`Ingreso: 2026-11-21`, `ANTIGÜEDAD LFT: 0 días`): `VACACIONES LFT: 12 días`, `DEVENGADOS: 12`, `SALDO RESTANTE: 12`. Captura: `page-2026-11-21T22-21-57-475Z.png`. |
| **B-03** | `/dashboard/company/employees/[id]` (Expediente Digital 360, pestaña `5. Vacaciones LFT`) | Ana solicitó 3 días hábiles (`2026-12-07` al `2026-12-09`) y la empresa aprobó en 2 pasos (Vo.Bo. Líder → Aprobación Final RH). Se recargó el Expediente Digital 360 de Ana (`/dashboard/company/employees/80d85f79-fab7-4126-bda9-fedec961cad7`) y se abrió `5. Vacaciones LFT`. (Mismo caso para Luis tras aprobarle 3 días). | Reflejar `Días Disfrutados: 3 días`, `Saldo Disponible en Tiempo Real: 11 días` y listar la solicitud aprobada en `Historial de Solicitudes de Vacaciones & Permisos`. | Sigue mostrando `Días Disfrutados: 0 días`, `Saldo Disponible en Tiempo Real: 14 días` y `Sin solicitudes de vacaciones — No se han registrado solicitudes de vacaciones o permisos para este empleado`. (En el portal del empleado sí muestra `3 días` gozados y `11 días` disponibles). | Texto exacto en `5. Vacaciones LFT` post-aprobación: `Días Disfrutados: 0 días`, `Saldo Disponible en Tiempo Real: 14 días`, `Sin solicitudes de vacaciones`. Captura: `page-2026-11-21T22-31-34-334Z.png`. |
| **B-04** | `/dashboard/candidate/documents` (Dossier del candidato) | Se intentó subir un PDF válido (`qa-local-doc.pdf`) en `Identificación Oficial (INE / Pasaporte)` y en `Currículum Vitae (CV)`. | Archivo subido al bucket `profile_documents` (`200 OK`) y visible en el dossier del candidato y posterior expediente laboral al contratarlo. | Ambas peticiones fallan con `HTTP 400 Bad Request` en Storage (el bucket `profile_documents` existe con `public = false`, probable fallo de política RLS o formato de ruta). Los archivos no quedan adjuntos; al contratar al candidato su expediente solo muestra el contrato, sin INE ni CV. | Consola/Network: `[POST] http://127.0.0.1:55321/storage/v1/object/profile_documents/934f29b3-0130-4e7b-aa21-da76c0e42bd1/ine_passport.pdf => [400] Bad Request` y `.../cv.pdf => [400] Bad Request`. |

---

### Mayores

| ID | Ruta / Pantalla | Qué se hizo (Repro) | Qué se esperaba | Qué pasó en realidad | Evidencia (valores exactos / capturas) |
| --- | --- | --- | --- | --- | --- |
| **M-01** | `/dashboard/company/incidents`, `/dashboard/company/settings`, `/dashboard/company/attendance` | Se registraron 3 retardos para Ana en fechas distintas (`2026-11-18`, `19`, `20`), se aprobaron los 3 con `"Aplicar Incidencia a Pre-nómina"` y se buscaron paneles/ajustes de regla de retardos e impacto en pre-nómina en Incidencias, Configuración y Asistencia. | Existencia de un panel o ajuste visible con la regla de retardos (tolerancia en minutos, cuántos retardos equivalen a 1 falta, periodo de reinicio y efecto en nómina) e indicación clara del impacto tras 3 retardos aprobados. | No existe pantalla ni configuración de regla de retardos (en Asistencia solo hay un subtítulo estático `Tolerancia de 15 minutos`; en Configuración solo hay Apariencia, Cuenta y Seguridad, Suscripción y Notificaciones). Con 3 retardos aprobados para pre-nómina, Incidencias solo muestra la etiqueta `Aprobado` sin conteo acumulado, conversión a falta ni descuento/impacto visible (y Nómina está bloqueada hasta Semana 4). | Texto del panel tras 3 retardos aprobados: 3 tarjetas `Retardo de Turno` con estado `Aprobado`; cero indicadores de acumulación o impacto económico. |
| **M-02** | `/dashboard/company/incidents` y `/dashboard/company/leaves` (modales de registro) | En `"Registrar Nueva Incidencia Laboral"` se seleccionó `qa-local-Ana — Cocinera Senior` en `Empleado de la Plantilla *`. En `"Registrar Vacaciones o Permiso"` se seleccionó `qa-local-Luis` en `Empleado de la Plantilla`. | El combobox debe mostrar el nombre del empleado seleccionado. | En ambos modales el trigger de Base UI Select muestra el **UUID crudo** del registro en vez del nombre del empleado. | Valores exactos mostrados: `80d85f79-fab7-4126-bda9-fedec961cad7` (Incidencias) y `d09e16df-3617-4838-b023-7e9e86b84418` (Vacaciones). Captura: `page-2026-11-21T22-22-36-052Z.png`. |
| **M-03** | `/dashboard/candidate/leaves` y `/dashboard/company/leaves` (catálogo de tipos de permiso) | Se desplegó el selector `Tipo de Solicitud` tanto en el portal del empleado como en el panel de empresa. | Incluir: Vacaciones LFT, Día Económico, Matrimonio, Paternidad, Luto e **Incapacidad IMSS** (enfermedad general / riesgo de trabajo). | Solo existe `Incapacidad por Maternidad (84 días IMSS)`; falta el tipo general **Incapacidad IMSS**. | Opciones reales: `Vacaciones Anuales LFT (Art. 76)`, `Días Económicos`, `Permiso por Matrimonio`, `Permiso por Paternidad`, `Incapacidad por Maternidad (84 días IMSS)`, `Permiso por Luto`, `Permiso con Goce de Sueldo`, `Permiso sin Goce de Sueldo`. |
| **M-04** | `/dashboard/company/employees/[id]` (Expediente Digital 360 — encabezado y pestaña `2. Contrato & Salario`) | Se abrió el Expediente Digital 360 de Ana (`$11,000 MXN` quincenales) y de Luis (`$12,000 MXN` quincenales). | La etiqueta del salario debe mostrar la periodicidad real (`Salario Bruto Quincenal`), no `Mensual`. | Tanto el encabezado como `2. Contrato & Salario` muestran `Salario Bruto Mensual: $11,000 MXN` justo encima de `Periodicidad de Pago: Quincenal`. | Captura: `page-2026-11-21T22-28-41-993Z.png`. Valores exactos: `Salario Bruto Mensual $11,000 MXN` + `Periodicidad de Pago Quincenal`. |
| **M-05** | `/register/candidate` (Registro de candidato) | Se abrió el calendario de `Fecha de nacimiento *` y se eligió el día `10/11/2006` (y previamente `15/11/1995`). | El botón del calendario debe mostrar la fecha elegida (`10 de noviembre de 2006`). | El popover se cierra y el valor sí se guarda en estado/BD (`birth_date: "2006-11-10"`), pero la etiqueta del botón **nunca se actualiza** y permanece en `"Selecciona tu fecha de nacimiento"`. | Botones tras elegir día 10: `["Selecciona tu fecha de nacimiento", "", "Crear Cuenta de Candidato"]`; en BD `auth.users.raw_user_meta_data.birth_date = "2006-11-10"`. |
| **M-06** | `/dashboard/company/vacancies` (Eliminar vacante) | Se clonó `qa-local-Cocinero B` → `qa-local-Cocinero B (Copia)`, se abrió el menú → `Eliminar vacante` y se pulsó `Eliminar Definitivamente`. | Tras confirmar la eliminación, el diálogo debe cerrarse automáticamente. | La vacante se elimina, pero el `alertdialog` permanece abierto (`stillOpen: 1` tras 2 s) hasta pulsar `Escape`. | Reproducido en `qa-local-Cocinero B (Copia)` y también en `qa-local-Cocinero B` durante la limpieza. |
| **M-07** | `/dashboard/company/vacancies` (Carga inicial de la lista) | Con 1 vacante publicada activa, se recargó `/dashboard/company/vacancies`. | No mostrar `0` totales y luego brincar a `1` al terminar de cargar (usar SSR o skeleton). | En el primer pintado (`domcontentloaded`) muestra `Vacantes totales: 0`, `Activas: 0`, y luego cambia a `1` cuando responde el fetch en cliente. | Snapshot `domcontentloaded`: `Vacantes totales\n0\nTodos los estados\nActivas\n0` → post-fetch: `Vacantes totales\n1\nActivas\n1`. |

---

### Menores

| ID | Ruta / Pantalla | Descripción | Esperado vs Real | Evidencia |
| --- | --- | --- | --- | --- |
| **m-01** | `/dashboard/candidate/leaves` | Palabras/números pegados por falta de espacio en concatenación JSX. | Espacios correctos entre número/etiqueta y texto. | `14días hábiles`, `14días/año`, `0días`, `3días`, `25% mínimo legal• Est. $1,283 MXN`, `...Vacaciones Dignas):Los colaboradores...`, `Observaciones:qa-local-Vacaciones de Ana dic 2026`. |
| **m-02** | `/dashboard/candidate/leaves` (modal `Solicitar Vacaciones o Permiso`) | El selector `Tipo de Solicitud` muestra el valor interno enum en minúsculas. | Mostrar etiqueta legible `Vacaciones Anuales LFT (Art. 76)`. | Muestra `vacaciones` en el combobox cerrado. |
| **m-03** | `/login`, `/dashboard/candidate/*`, modales, mapa OSM | Textos en inglés expuestos en la UI. | Toda la interfaz y mensajes de error en español. | En `/login` al intentar entrar con cuenta eliminada: `Error al iniciar sesión / User is banned`; sidebar candidato: `Dashboard`, `Toggle Sidebar`; modales sr-only: `Close`; mapa OSM: `Zoom in`, `Zoom out`. |
| **m-04** | `/dashboard/candidate/incidents`, `/dashboard/candidate/leaves` | Título de documento HTML con sufijo duplicado. | `<Página> \| K'anPro`. | `Mis Incidencias \| K'anPro \| K'anPro` y `Mis Vacaciones & Permisos LFT \| K'anPro \| K'anPro`. |
| **m-05** | `/dashboard/company/employees` (tabla y modal rápido) | El campo `Ubicación` / `Ubicación / Domicilio` muestra el nombre del área y el encabezado duplica el área. | Mostrar sucursal/domicilio real y el área una sola vez. | Columna `Ubicación: qa-local-Cocina`; header modal: `Cocinera Senior • qa-local-Cocina • qa-local-Cocina`; `Ubicación / Domicilio: qa-local-Cocina`. |
| **m-06** | `/dashboard/company/employees` y `[id]` | El cálculo de `SDI (IMSS)` usa factor de integración del Año 1 (`1.0493`, 12 días) incluso cuando la empleada está en Año 2 (`14 días` LFT). | Factor Año 2 = `1 + 15/365 + (14×0.25)/365 = 1.0507` → `$733.33 × 1.0507 = $770.50 MXN`. | Para Ana (`$733.33` diario, 14 días LFT) muestra `SDI: $769.48 MXN` (`733.33 × 1.0493`). |
| **m-07** | `/dashboard/candidate/settings` | Sección `Dispositivos activos` muestra una sesión móvil ficticia en una cuenta recién creada. | Mostrar solo sesiones reales del usuario. | Cuenta recién creada muestra `2 Sesiones Activas` incluyendo `Dispositivo Móvil • Safari — Última actividad: Hace 2 horas`. |
| **m-08** | `/dashboard/company/contracts` y `/dashboard/candidate/contracts` | Antes de la firma del trabajador, el panel de empresa ya marca el contrato como `🟢 Contrato Vigente` y muestra un botón `Firmar Trabajador` del lado empleador. Además, el visor del candidato muestra nombre comercial (`qa-local-empresa`) en lugar de la razón social (`qa-local-empresa S.A. de C.V.`). | Estatus `Pendiente de firma` hasta completar ambas firmas y razón social consistente en ambos visores. | Verificado en folio `KAN-CTR-2026-765`. |

---

## Verificaciones que SÍ pasaron (Checklist de referencia)

- **Parte 0 — Sanity**:
  - Registro y onboarding de empresa (`/register/company` → `/onboarding` → `/dashboard/company`) y candidato (`/register/candidate` → `/dashboard/candidate`) redirigen sin quedar atascados ni pedir confirmación de correo en local.
  - BD local confirmada en Network (`http://127.0.0.1:55321`).
  - Módulos desbloqueados: `Incidencias` y `Permisos y vacaciones`. Bloqueados con aviso claro de semana: `Nómina (Semana 4)`, `Evaluaciones (Semana 3)`, `Reportes (Semana 4)`, `Preparar nómina (Semana 4)`, `Matriz 9-Box (Semana 3)`.
- **Parte 1.1 — Empleados**:
  - Creación de área `qa-local-Cocina`; el selector de área muestra `qa-local-Cocina` (no "Sin áreas creadas").
  - Salario diario correcto en formulario y modal rápido: `$10,500 → $700.00`, `$12,000 → $800.00`, edición de Ana a `$11,000 → $733.33` persiste tras recargar.
- **Parte 1.2 — Incidencias (parcial)**:
  - Registro de 3 retardos, descarga de `Acta Administrativa (PDF)` (`acta-administrativa-F4D18929.pdf`), notificaciones en portal de Ana (`3 sin leer`), envío de descargo y marca `"Estoy enterado"` funcionan correctamente.
- **Parte 1.3 — Vacaciones (parcial)**:
  - Historial del empleado se actualiza automáticamente al enviar solicitud sin recargar.
  - Aprobación configurable en 1 paso o **2 pasos** (`Vo.Bo. Líder → Aprobación Final RH`) funciona correctamente.
  - Descarga de constancia oficial (`constancia-vacaciones-BF922F4F.pdf`) funciona.
  - Calendario corporativo detecta correctamente el solapamiento entre Ana y Luis en `qa-local-Cocina` (`2026-12-07 al 2026-12-09`).
- **Parte 1.4 — Vacantes (parcial)**:
  - Wizard de 4 pasos con preset Cocinero, sueldo quincenal y ambos canales; contacto viene vacío (sin datos ficticios); publicar, clonar, pausar y reactivar funcionan; no aparece banner `"Borrador previo"` al editar una vacante publicada.
- **Parte 1.5 — Asistencia, Contratos, SAT**:
  - Fecha local correcta en Asistencia (`2026-11-21`) y QR de sucursal con geocerca (`150 m`, `20.9676, -89.6241`).
  - Contratos accesible (`/dashboard/company/contracts`).
  - Verificación SAT: edición de RFC (`QLE261121AB1`) y Razón social (`qa-local-empresa S.A. de C.V.`) persiste tras recargar usando solo `"Guardar cambios"`.
- **Parte 2 — Candidato ↔ Empresa (parcial)**:
  - Botón de WhatsApp con enlace válido sin dígitos duplicados (`https://wa.me/529991234567?text=...`).
  - Postulación en 1 clic, pipeline completo (`Pendiente → En revisión → Preseleccionado → Entrevista → Contratado`), contratación quincenal (`$14,000 → $933.33`), contrato con empresa, RFC, CURP, folio estable (`KAN-CTR-2026-765`), firma del patrón y firma del trabajador en su portal funcionan correctamente.
  - Empleado contratado aparece en Plantilla con área real (`qa-local-Cocina`) y CURP sincronizada.
- **Parte 3 — Limpieza**:
  - Vacantes eliminadas, 3 empleados dados de baja y cuentas `qa-local-empresa` y `qa-local-candidato` eliminadas desde la UI (re-login rechazado en ambas).
  - Restos `qa-local-*` (usuarios de empleados dados de baja y registros anonimizados) purgados de la BD local; verificación final: `0` usuarios, `0` departamentos y `0` perfiles `qa-local-*`.
