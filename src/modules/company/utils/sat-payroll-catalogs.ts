export interface SatCatalogOption {
  code: string;
  label: string;
}

export const SAT_STATES: readonly SatCatalogOption[] = [
  { code: "AGU", label: "AGU — Aguascalientes" },
  { code: "BCN", label: "BCN — Baja California" },
  { code: "BCS", label: "BCS — Baja California Sur" },
  { code: "CAM", label: "CAM — Campeche" },
  { code: "CHP", label: "CHP — Chiapas" },
  { code: "CHH", label: "CHH — Chihuahua" },
  { code: "CMX", label: "CMX — Ciudad de México" },
  { code: "COA", label: "COA — Coahuila" },
  { code: "COL", label: "COL — Colima" },
  { code: "DUR", label: "DUR — Durango" },
  { code: "GUA", label: "GUA — Guanajuato" },
  { code: "GRO", label: "GRO — Guerrero" },
  { code: "HID", label: "HID — Hidalgo" },
  { code: "JAL", label: "JAL — Jalisco" },
  { code: "MEX", label: "MEX — Estado de México" },
  { code: "MIC", label: "MIC — Michoacán" },
  { code: "MOR", label: "MOR — Morelos" },
  { code: "NAY", label: "NAY — Nayarit" },
  { code: "NLE", label: "NLE — Nuevo León" },
  { code: "OAX", label: "OAX — Oaxaca" },
  { code: "PUE", label: "PUE — Puebla" },
  { code: "QUE", label: "QUE — Querétaro" },
  { code: "ROO", label: "ROO — Quintana Roo" },
  { code: "SLP", label: "SLP — San Luis Potosí" },
  { code: "SIN", label: "SIN — Sinaloa" },
  { code: "SON", label: "SON — Sonora" },
  { code: "TAB", label: "TAB — Tabasco" },
  { code: "TAM", label: "TAM — Tamaulipas" },
  { code: "TLA", label: "TLA — Tlaxcala" },
  { code: "VER", label: "VER — Veracruz" },
  { code: "YUC", label: "YUC — Yucatán" },
  { code: "ZAC", label: "ZAC — Zacatecas" },
];

export const SAT_CONTRACT_TYPES: readonly SatCatalogOption[] = [
  { code: "01", label: "01 — Tiempo indeterminado" },
  { code: "02", label: "02 — Obra determinada" },
  { code: "03", label: "03 — Tiempo determinado" },
  { code: "04", label: "04 — Por temporada" },
  { code: "05", label: "05 — Sujeto a prueba" },
  { code: "06", label: "06 — Capacitación inicial" },
  { code: "09", label: "09 — Sin relación laboral" },
  { code: "99", label: "99 — Otro contrato" },
];

export const SAT_REGIME_TYPES: readonly SatCatalogOption[] = [
  { code: "02", label: "02 — Sueldos (incluye ingresos señalados en Art. 94 fracc. I)" },
  { code: "03", label: "03 — Jubilados" },
  { code: "04", label: "04 — Pensionados" },
  { code: "05", label: "05 — Asimilados miembros sociedades cooperativas" },
  { code: "09", label: "09 — Asimilados honorarios" },
  { code: "12", label: "12 — Jubilados o pensionados" },
  { code: "13", label: "13 — Indemnización o separación" },
  { code: "99", label: "99 — Otro régimen" },
];

export const SAT_WORKDAY_TYPES: readonly SatCatalogOption[] = [
  { code: "01", label: "01 — Diurna" },
  { code: "02", label: "02 — Nocturna" },
  { code: "03", label: "03 — Mixta" },
  { code: "04", label: "04 — Por hora" },
  { code: "05", label: "05 — Reducida" },
  { code: "06", label: "06 — Continuada" },
  { code: "07", label: "07 — Partida" },
  { code: "08", label: "08 — Por turnos" },
  { code: "99", label: "99 — Otra jornada" },
];

export const SAT_RISK_CLASSES: readonly SatCatalogOption[] = [
  { code: "1", label: "1 — Clase I (Riesgo mínimo)" },
  { code: "2", label: "2 — Clase II (Riesgo bajo)" },
  { code: "3", label: "3 — Clase III (Riesgo medio)" },
  { code: "4", label: "4 — Clase IV (Riesgo alto)" },
  { code: "5", label: "5 — Clase V (Riesgo máximo)" },
];

export const SAT_ISSUER_FISCAL_REGIMES: readonly SatCatalogOption[] = [
  { code: "601", label: "601 — General de Ley Personas Morales" },
  { code: "603", label: "603 — Personas Morales con Fines no Lucrativos" },
  { code: "612", label: "612 — Personas Físicas con Actividades Empresariales y Profesionales" },
  { code: "620", label: "620 — Sociedades Cooperativas de Producción" },
  { code: "621", label: "621 — Incorporación Fiscal" },
  { code: "626", label: "626 — Régimen Simplificado de Confianza (RESICO)" },
];
