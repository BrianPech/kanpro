# Mapa de Documentación Oficial de Facturapi

Fuente índice actualizada por Facturapi: `https://docs.facturapi.io/llms.txt`
Referencia completa de API v2: `https://docs.facturapi.io/api-es/` (inglés: `https://docs.facturapi.io/api-en/`)
Context7 Library ID (SDK Node/TS): `/facturapi/facturapi-node`

## Fundamentos (Getting Started)

| Tema | URL oficial |
|---|---|
| Introducción | https://docs.facturapi.io/docs/intro/ |
| Inicio rápido | https://docs.facturapi.io/docs/quickstart/ |
| Instalación de SDKs | https://docs.facturapi.io/docs/getting-started/install/ |
| Autenticación y llaves | https://docs.facturapi.io/docs/getting-started/authenticate/ |
| Conceptos (roles, ambientes, recursos) | https://docs.facturapi.io/docs/getting-started/concepts/ |
| Onboarding de organizaciones (CSD, carta manifiesto) | https://docs.facturapi.io/docs/getting-started/organization-onboarding/ |
| Formato de fechas y zonas horarias | https://docs.facturapi.io/docs/getting-started/dates/ |
| Idempotencia (`idempotency_key`, HTTP 409) | https://docs.facturapi.io/docs/getting-started/idempotency/ |
| Rate limits (HTTP 429, `Retry-After`) | https://docs.facturapi.io/docs/getting-started/rate-limits/ |
| Manejo de errores (`code`, `Accept-Language`) | https://docs.facturapi.io/docs/getting-started/errors/ |

## Guías de Recursos y CFDI 4.0

| Tema | URL oficial |
|---|---|
| Clientes | https://docs.facturapi.io/docs/guides/customers/ |
| Enlace de edición de cliente | https://docs.facturapi.io/docs/guides/customer-edit-link/ |
| Productos | https://docs.facturapi.io/docs/guides/products/ |
| Facturas (CFDI general) | https://docs.facturapi.io/docs/guides/invoices/ |
| CFDI de Ingreso | https://docs.facturapi.io/docs/guides/invoices/ingreso/ |
| CFDI de Egreso (Notas de crédito) | https://docs.facturapi.io/docs/guides/invoices/egreso/ |
| CFDI de Pago (Complemento de pago) | https://docs.facturapi.io/docs/guides/invoices/pago/ |
| CFDI de Nómina (`type: 'N'`) | https://docs.facturapi.io/docs/guides/invoices/nomina/ |
| CFDI de Traslado | https://docs.facturapi.io/docs/guides/invoices/traslado/ |
| Constancias de Retención | https://docs.facturapi.io/docs/guides/invoices/retencion/ |
| CFDI Relacionados | https://docs.facturapi.io/docs/guides/invoices/relacionados/ |
| Complementos | https://docs.facturapi.io/docs/guides/invoices/complementos/ |
| Cancelaciones (motivos SAT 01–04) | https://docs.facturapi.io/docs/guides/invoices/cancelaciones/ |
| Facturación asíncrona (`async: true` / >2 MB) | https://docs.facturapi.io/docs/guides/invoices/async-invoices/ |
| Intermitencias (HTTP 202 y recuperación) | https://docs.facturapi.io/docs/guides/invoices/intermitencias/ |
| Personalización de PDF | https://docs.facturapi.io/docs/guides/invoices/customization/ |
| Borradores (Drafts) | https://docs.facturapi.io/docs/guides/drafts/ |
| Recibos (E-Receipts y Factura global) | https://docs.facturapi.io/docs/guides/receipts/ |
| Autofactura | https://docs.facturapi.io/docs/guides/self-invoice/ |
| Organizaciones (Multi-RFC) | https://docs.facturapi.io/docs/guides/organizations/ |
| Equipo y permisos | https://docs.facturapi.io/docs/guides/team-management/ |
| Paginación (página y cursor) | https://docs.facturapi.io/docs/guides/pagination/ |
| Facturapi MCP remoto (opcional) | https://docs.facturapi.io/docs/guides/mcp-server/ |

## Recursos del SDK `facturapi` v6.1.0

- `facturapi.invoices`: `create`, `retrieve`, `list`, `cancel`, `sendByEmail`, `downloadPdf`/`Xml`/`Zip`, `downloadPdfUrl`/`XmlUrl`/`ZipUrl`, `paymentSummary`, `createZipRequest`, `updateDraft`, `stampDraft`, `copyToDraft`
- `facturapi.customers`: `create`, `createNational`, `createForeign`, `createGeneric`, `retrieve`, `list`, `update`, `del`
- `facturapi.products`: `create`, `retrieve`, `list`, `update`, `del`
- `facturapi.receipts`: `create`, `retrieve`, `list`, `invoice`, `invoiceGlobal`, `toInvoice`, `previewToInvoicePdf`, `updateCustomer`, `cancel`
- `facturapi.retentions`: `create`, `retrieve`, `list`, `cancel`, `updateDraft`, `stampDraft`, `copyToDraft`
- `facturapi.organizations`: `create`, `retrieve`, `list`, `updateLegal`, `uploadCertificate`, `uploadFiel`, `downloadManifiestoZipUrl`, `updateCustomization`, `createSeriesGroup`
- `facturapi.catalogs`: `searchProducts`, `listProductCategories`, `getProductCategory`, `searchUnits`, `searchZipCodes`, `getZipCode`, `searchCountries`, `searchTaxSystems`, `searchInvoiceUses`
- `facturapi.nominaCatalogs`, `facturapi.cartaPorteCatalogs`, `facturapi.comercioExteriorCatalogs`
- `facturapi.webhooks`: `create`, `list`, `retrieve`, `update`, `del`, `validateSignature`
