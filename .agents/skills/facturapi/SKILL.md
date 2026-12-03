---
name: facturapi
description: >-
  Guía oficial y mejores prácticas para integrar el SDK de Facturapi (v6+, API v2) en KanPro:
  emisión y cancelación de CFDI 4.0 (ingreso, egreso, pago, nómina, traslado, retenciones),
  clientes, productos, recibos, organizaciones multi-RFC, webhooks, catálogos del SAT,
  idempotencia, rate limits e intermitencias. Úsala siempre que se escriba, depure o revise
  código que use la librería `facturapi` o cualquier flujo de facturación/timbrado.
---

# Facturapi (SDK v6 / API v2) en KanPro

## 1. Cómo consultar documentación oficial y siempre actualizada

Antes de escribir o modificar código con `facturapi`, consulta en este orden:

1. **Tipos y docs exactos de la versión instalada** (fuente de verdad de la versión en `package.json`):
   - `node_modules/facturapi/dist/index.d.ts` (contratos exactos de entrada/salida y enums)
   - `node_modules/facturapi/README.md` y `node_modules/facturapi/CHANGELOG.md`
2. **Context7 MCP** (SDK Node/TypeScript):
   - Library ID: `/facturapi/facturapi-node`
   - Usar `query-docs` con `language: "TypeScript"` y una consulta enfocada a un solo concepto.
3. **Documentación oficial en vivo** (reglas fiscales del SAT, flujos, guías y API v2):
   - Índice máquina-legible oficial: `https://docs.facturapi.io/llms.txt`
   - Mapa curado de guías y endpoints: [references/docs-map.md](./references/docs-map.md)

## 2. Reglas de arquitectura en KanPro

- **Solo servidor:** Todo cliente o servicio de Facturapi debe incluir `import 'server-only'` y nunca exponerse a componentes cliente.
- **Patrón Schema ➔ Handler ➔ Service:**
  - `schemas/*.schema.ts`: valida payloads fiscales con Zod antes de tocar Facturapi.
  - `actions/*.ts` / `route.ts`: valida sesión, permisos multitenant y delega al Service; nunca llama a `facturapi.*` directamente con lógica de negocio.
  - `services/*.ts`: encapsula las llamadas a `facturapi`, manejo de `FacturapiError`, idempotencia y mapeo de resultados.
- **Llaves y ambientes:**
  - `sk_test_*`: ambiente de pruebas (sin validez fiscal, no se envía al SAT).
  - `sk_live_*`: ambiente de producción (timbrado real ante el SAT).
  - `sk_user_*`: llave de cuenta para administrar múltiples organizaciones emisoras (multi-RFC), usuarios, roles e invitaciones.
  - Nunca hardcodear llaves ni generar llaves dinámicamente por request (existen límites de creación y caducan tras 1 año sin uso).

## 3. Particularidades críticas del SDK v6 (`facturapi@^6.1.0`)

- **Imports:** Importar siempre desde `'facturapi'` (`import Facturapi, { FacturapiError, PaymentForm, type Invoice } from 'facturapi'`). Prohibido importar rutas internas (`facturapi/dist/...`).
- **Fechas en respuestas:** En v6, timestamps como `created_at`, `date`, `expires_at` y fechas en eventos de webhook llegan como objetos `Date` (ya no `string`). Las fechas del timbre SAT y fechas calendario siguen siendo `string`.
- **Fechas en peticiones:** Enviar preferentemente ISO 8601 en UTC (`toISOString()`). Sin zona horaria, Facturapi asume la zona horaria del código postal de la organización emisora.
- **Narrowing de estados:** `Invoice` distingue `draft`, `pending`, `failed` y `valid`; verificar `invoice.status` antes de acceder a `uuid` o `stamp`.
- **Paginación y filtros:** `list()` serializa objetos (`date: { gte, lt }`) con notación de corchetes y devuelve `SearchResult<T>` donde `page`, `total_pages`, `total_results`, `next_cursor` y `previous_cursor` son opcionales.

## 4. Manejo de errores y resiliencia (obligatorio en producción)

### `FacturapiError`
- Capturar con `error instanceof FacturapiError` usando el mismo estilo de import (ESM) que el cliente.
- **Decidir lógica siempre por `error.code` y `error.status`**, nunca parseando `error.message` (puede cambiar de redacción o idioma).
- Registrar `error.logId` (`x-facturapi-log-id`) y `error.errors` (`[{ code, message, path, source }]`) en logs de servidor sin exponer detalles sensibles al cliente.
- Para fijar idioma de mensajes: `new Facturapi(apiKey, { headers: { 'Accept-Language': 'es' } })`.

### Idempotencia (`idempotency_key`)
- En operaciones de creación críticas (facturas, recibos, retenciones), generar un `idempotency_key` determinista (máx. 100 caracteres) antes de enviar y reutilizar **exactamente el mismo** en reintentos.
- Alcance de unicidad: `organización + ambiente (test/live) + tipo de recurso`.
- Ante HTTP `409` (`code: 'idempotency_key_in_use'`), la API **no** devuelve el recurso original ni confirma fallo: consultar el estado existente o esperar a que libere/expire la reserva (10 min si hubo interrupción).

### Rate Limits (`429`)
- Respetar el header `error.headers['retry-after']` con backoff exponencial + jitter.
- Para timbrado masivo (ej. nómina de múltiples empleados), procesar con cola/concurrencia controlada y nunca en ráfagas síncronas desde una sola request HTTP.

### Intermitencias (`202 Accepted`) y Facturación Asíncrona
- Ante intermitencias del PAC/PADE (HTTP `202`) o facturas asíncronas (`{ async: true }` o payload > 2 MB), la factura queda en `status: 'pending'` con `uuid: null` y `stamp: null`.
- En `202`, Facturapi reserva el folio 6 horas y ejecuta hasta 5 intentos de recuperación (cada 10 min).
- **Nunca recrear la factura ni reutilizar su folio mientras siga en `pending`.** Sincronizar el estado final vía webhook `invoice.status_updated` o consultando `facturapi.invoices.retrieve(id)`.

## 5. Flujos frecuentes y buenas prácticas

- **Clientes:** Registrar clientes previamente (`customers.createNational`, `createForeign`, `createGeneric`, o `create`) y guardar `customer.id` en la base de datos para validar RFC/régimen/CP antes de timbrar.
- **Cancelaciones:** Solo cancelar facturas con `status: 'valid'` (`draft` se elimina). Enviar motivo SAT obligatorio (`01` requiere `substitution` con UUID o ID sustituto; `02`, `03`, `04` según caso). Considerar `cancellation_status` (`pending`, `verifying`, `accepted`, `rejected`).
- **Descargas:** Usar `downloadPdfUrl`, `downloadXmlUrl`, `downloadZipUrl` para enlaces temporales controlados (no públicos indefinidamente), o `downloadPdf`/`downloadXml`/`downloadZip` (streams en Node.js) para persistir en storage propio.
- **Webhooks:** Validar siempre la firma con `facturapi.webhooks.validateSignature(...)` usando el body crudo (`rawBody`) antes de procesar cualquier evento.
- **Nómina (CFDI tipo `'N'`):** Consultar `facturapi.nominaCatalogs` (`searchPerceptions`, `searchDeductions`, etc.) y la guía oficial de nómina en [references/docs-map.md](./references/docs-map.md).
