export interface FAQItem {
  question: string;
  answer: string;
}

export interface FAQCategory {
  id: string;
  label: string;
  description: string;
  faqs: FAQItem[];
}

export const DEFAULT_FAQ_CATEGORIES: FAQCategory[] = [
  {
    id: "empresas",
    label: "Empresas & Operación RH",
    description: "Reclutamiento, radar de talento, checador QR y expediente digital.",
    faqs: [
      {
        question: "¿K'anPro cobra comisión por cada persona contratada?",
        answer:
          "No. No cobramos comisiones por colocación de personal ni deducimos porcentajes del sueldo del trabajador. La vinculación entre tu negocio y el talento es 100% directa y transparente.",
      },
      {
        question: "¿Cómo funciona el Checador QR de asistencia y geocercas GPS?",
        answer:
          "Desde tu panel de Asistencia generas un Cartel QR oficial para imprimir y colocar en tu sucursal. Los colaboradores escanean el código desde la cámara de su teléfono móvil; el sistema valida su coordenada geográfica, calcula la puntualidad con la tolerancia de 15 minutos por ley y registra retardos o asistencias en tiempo real sin requerir hardware biométrico costoso.",
      },
      {
        question: "¿Qué es el Radar de Talento Peninsular y cómo se usa?",
        answer:
          "Es un motor de búsqueda proactivo que te permite explorar perfiles disponibles en Mérida, Cancún, Playa del Carmen, Tulum, Cozumel y Chetumal. Puedes filtrar por puesto deseado, habilidades y experiencia, e invitar directamente a candidatos calificados a tus vacantes abiertas en un clic.",
      },
      {
        question: "¿Cómo gestiono el Expediente Digital 360 y las Vacaciones LFT de mi plantilla?",
        answer:
          "Cada empleado contratado cuenta con un expediente centralizado con sus datos fiscales (RFC, CURP, NSS), salario diario integrado (SDI), contratos y constancias. Además, el módulo de Vacaciones Dignas (Art. 76 LFT) calcula automáticamente los días de descanso acumulados por antigüedad y permite autorizar o denegar solicitudes con un clic.",
      },
      {
        question: "¿Cómo publico mi primera vacante y cuánto tarda en activarse?",
        answer:
          "El wizard guiado toma 4 pasos: puesto y horario, ubicación y sueldo en MXN, descripción detallada y beneficios (IMSS, propinas, comedor, transporte). Una vez publicada, se indexa al instante en la bolsa peninsular.",
      },
    ],
  },
  {
    id: "candidatos",
    label: "Candidatos & Colaboradores",
    description: "Bolsa de trabajo, expediente verificado y portal del empleado.",
    faqs: [
      {
        question: "¿Tiene algún costo registrar mi CV o postularme a vacantes?",
        answer:
          "No. K'anPro es 100% gratuito para todos los trabajadores y profesionistas. Nunca te cobraremos por crear tu expediente, verificar tus datos ni por postularte a las ofertas de empleo.",
      },
      {
        question: "¿Qué ocurre con mi cuenta una vez que soy contratado por una empresa?",
        answer:
          "Tu cuenta evoluciona a tu Portal del Empleado oficial. Desde allí puedes marcar tu asistencia diaria escaneando el código QR de tu sucursal, revisar y firmar tus contratos laborales digitales y consultar tu saldo de vacaciones por ley para solicitar descansos.",
      },
      {
        question: "¿Cómo sé que una oferta de trabajo es legítima y no un fraude?",
        answer:
          "Todas las empresas empleadoras con el distintivo 'Empresa Verificada' pasaron por una auditoría legal corporativa ante K'anPro, validando su Acta Constitutiva, Razón Social y RFC ante el SAT. Además, todas las vacantes publican su salario real en MXN y prestaciones obligatorias.",
      },
      {
        question: "¿Cómo funciona el cálculo de Vacaciones Dignas (Art. 76 LFT)?",
        answer:
          "Conforme a la reforma laboral mexicana, acumulas un mínimo de 12 días laborables pagados al cumplir tu primer año, aumentando 2 días por cada año adicional hasta llegar a 20. El sistema calcula tus días automáticamente según tu fecha de ingreso.",
      },
      {
        question: "¿Cómo se protegen mis documentos personales (INE, CURP, comprobantes)?",
        answer:
          "Tus documentos se resguardan cifrados conforme a la Ley Federal de Protección de Datos Personales (LFPDPPP). Solo las empresas a cuyas vacantes te postules o que cuenten con tu autorización expresa tienen acceso a cotejar tu documentación.",
      },
    ],
  },
  {
    id: "seguridad",
    label: "Certeza Jurídica & SAT",
    description: "Auditoría legal de 13 puntos, cumplimiento LFT y contratos digitales.",
    faqs: [
      {
        question: "¿Qué es el Sello de Verificación de 13 Requisitos SAT?",
        answer:
          "Es el proceso de debida diligencia de K'anPro para personas morales y físicas con actividad empresarial: cotejamos denominación social, Acta Constitutiva en PDF, RFC válido de 12 o 13 posiciones, Constancia de Situación Fiscal (CSF) actualizada, domicilio fiscal, identificación oficial y Poder Notarial del representante legal.",
      },
      {
        question: "¿Qué validez tienen los contratos y firmas digitales en la plataforma?",
        answer:
          "Los contratos laborales generados en la plataforma se apegan a los lineamientos de la Ley Federal del Trabajo (tiempo determinado, indeterminado, obra determinada o periodo de prueba) y permiten estampar firma electrónica con registro de fecha, hora y trazabilidad legal.",
      },
    ],
  },
  {
    id: "cobertura",
    label: "Cobertura en la Península",
    description: "Presencia regional, turnos y sectores operativos.",
    faqs: [
      {
        question: "¿En qué ciudades opera actualmente K'anPro?",
        answer:
          "Operamos activamente en los polos turísticos y urbanos del Sureste: Cancún, Playa del Carmen, Tulum, Cozumel, Chetumal (Quintana Roo) y Mérida (Yucatán), con filtros específicos por zonas y colonias.",
      },
      {
        question: "¿Qué tipo de puestos y sectores atiende la plataforma?",
        answer:
          "Especialmente personal operativo, técnico y administrativo para hotelería, restaurantes, comercio minorista, logística, mantenimiento, construcción y servicios corporativos propios de la economía regional.",
      },
    ],
  },
];
