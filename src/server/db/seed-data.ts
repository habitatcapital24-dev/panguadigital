/**
 * DATOS FICTICIOS DE DEMOSTRACIÓN.
 * Este catálogo base es genérico: sus valores, plazos y requisitos son referenciales e inventados.
 * Para el cantón Pangua, `normativa-pangua.ts` reemplaza algunos trámites con requisitos y tasas
 * tomados de ordenanzas públicas del GAD (como referencia, sin validez legal).
 * Los nombres de parroquias son datos geográficos públicos; personas, predios y montos son inventados.
 */

export const DEMO_PASSWORD = "Demo.Pangua.2026";

export const ID = {
  pangua: "00000000-0000-4000-8000-000000000001",
  valleVerde: "00000000-0000-4000-8000-000000000002",
};
export const uid = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

import type { CampoForm } from "@/lib/tramites/formulario";
export type { CampoForm };

/**
 * Clasifica un requisito: ¿es un documento a adjuntar? ¿es obligatorio?
 * Los requisitos que son datos (clave catastral, cuenta, descripción) se completan en el formulario.
 */
export function clasificarRequisito(descripcion: string): { esDocumento: boolean; obligatorio: boolean } {
  const d = descripcion.toLowerCase();
  const esDato = /^(clave catastral|cuenta en mi pangua|descripción del proyecto|ubicación referencial|datos de inscripción|dirección del establecimiento|clave catastral o datos)/.test(d);
  const opcional = /\((si aplica|si existe|opcional)\)/.test(d);
  return { esDocumento: !esDato, obligatorio: !opcional };
}

/** Tasa = monto fijo + valorUnitario × campo numérico del formulario; `zona` limita a predios urbanos o rurales. */
export type TasaSeed = {
  codigo: string; concepto: string; monto: number;
  valorUnitario?: number; campoBase?: string; zona?: "urbana" | "rural"; formula?: string; baseLegal?: string;
};

export type TramiteSeed = {
  slug: string;
  modulo: string;
  depto: string;
  nombre: string;
  descripcion: string;
  modalidad: "en_linea" | "informativo" | "proximamente";
  plazo?: number;
  palabras: string[];
  requisitos: string[];
  campos?: CampoForm[];
  tasas?: TasaSeed[];
  etapas?: string[];
  documentoResultado?: string;
  /** Servicios que no generan expediente (p. ej. pagar impuestos) llevan directo a su sección. */
  rutaDirecta?: string;
  /** Normativa en la que se basan requisitos y tasas (solo trámites ajustados a ordenanzas reales). */
  normativa?: string;
};

export const DEPARTAMENTOS = [
  { codigo: "DADM", nombre: "Dirección Administrativa" },
  { codigo: "DFIN", nombre: "Dirección Financiera" },
  { codigo: "DCAT", nombre: "Catastro y Avalúos" },
  { codigo: "DRP", nombre: "Registro de la Propiedad" },
  { codigo: "DPU", nombre: "Planificación y Urbanismo" },
  { codigo: "DDP", nombre: "Desarrollo Productivo" },
  { codigo: "DAC", nombre: "Atención Ciudadana" },
  { codigo: "DTI", nombre: "Tecnologías de la Información" },
];

export const MODULOS = [
  { codigo: "catastro", nombre: "Catastro y propiedades", icono: "map", depto: "DCAT",
    descripcion: "Consulta tus predios, avalúos y fichas catastrales; solicita certificados y actualizaciones." },
  { codigo: "registro-propiedad", nombre: "Registro de la Propiedad", icono: "scroll-text", depto: "DRP",
    descripcion: "Certificados de gravámenes, historial registral e inscripción de escrituras." },
  { codigo: "impuestos", nombre: "Impuestos y pagos", icono: "receipt", depto: "DFIN",
    descripcion: "Consulta impuestos prediales, tasas y obligaciones; paga en línea (simulado)." },
  { codigo: "construccion", nombre: "Construcción y urbanismo", icono: "hard-hat", depto: "DPU",
    descripcion: "Permisos de construcción, regulación urbana, planos, fraccionamientos y más." },
  { codigo: "legalizacion", nombre: "Legalización y regularización", icono: "file-check", depto: "DPU",
    descripcion: "Regulariza terrenos y construcciones, rectifica superficies y linderos." },
  { codigo: "negocios", nombre: "Negocios y emprendimientos", icono: "store", depto: "DDP",
    descripcion: "Patentes municipales, registro de actividades económicas e información para emprender." },
  { codigo: "proyectos", nombre: "Proyectos e inversiones", icono: "trending-up", depto: "DDP",
    descripcion: "Ventanilla digital para presentar proyectos inmobiliarios, turísticos, productivos y alianzas." },
  { codigo: "asistente-ia", nombre: "PANGUA IA", icono: "bot", depto: "DAC",
    descripcion: "Asistente virtual que te orienta sobre trámites, requisitos y pasos, citando sus fuentes." },
];

const ETAPAS_BASE = ["borrador", "recibido", "en_revision", "aprobado", "finalizado"];
const ETAPAS_PAGO = ["borrador", "recibido", "en_revision", "pendiente_pago", "aprobado", "finalizado"];

const CAMPO_PREDIO: CampoForm = { nombre: "predio", etiqueta: "Predio (clave catastral)", tipo: "predio", obligatorio: true };
const CAMPO_MOTIVO: CampoForm = { nombre: "motivo", etiqueta: "Motivo de la solicitud", tipo: "texto_largo", obligatorio: true };

export const TRAMITES: TramiteSeed[] = [
  // ---------------- CATASTRO
  { slug: "certificado-catastral", modulo: "catastro", depto: "DCAT", modalidad: "en_linea", plazo: 3,
    nombre: "Certificado catastral", descripcion: "Certificado con la información catastral y el avalúo vigente de un predio.",
    palabras: ["certificado", "catastro", "avaluo", "ficha", "predio", "clave catastral"],
    requisitos: ["Cédula de identidad del titular o autorización del titular", "Clave catastral del predio"],
    campos: [CAMPO_PREDIO, { nombre: "uso", etiqueta: "Uso del certificado", tipo: "seleccion", obligatorio: true, opciones: ["Trámite bancario", "Compraventa", "Trámite judicial", "Otro"] }],
    tasas: [{ codigo: "CAT-CERT", concepto: "Certificado catastral (valor demostrativo)", monto: 5 }],
    etapas: ETAPAS_PAGO, documentoResultado: "certificado_catastral" },
  { slug: "actualizacion-predial", modulo: "catastro", depto: "DCAT", modalidad: "en_linea", plazo: 15,
    nombre: "Actualización de información predial", descripcion: "Actualiza datos del predio: construcción, uso, dirección.",
    palabras: ["actualizar", "predio", "construccion", "datos", "catastro"],
    requisitos: ["Cédula del titular", "Fotografías actuales del predio", "Planos o croquis de la construcción (si aplica)"],
    campos: [CAMPO_PREDIO, { nombre: "cambio", etiqueta: "Información a actualizar", tipo: "texto_largo", obligatorio: true }],
    etapas: ETAPAS_BASE },
  { slug: "rectificacion-catastral", modulo: "catastro", depto: "DCAT", modalidad: "en_linea", plazo: 20,
    nombre: "Rectificación de datos catastrales", descripcion: "Corrige errores en la ficha catastral (nombres, áreas, ubicación).",
    palabras: ["rectificar", "error", "corregir", "ficha catastral"],
    requisitos: ["Cédula del titular", "Escritura demostrativa del predio", "Documento que sustente la corrección"],
    campos: [CAMPO_PREDIO, CAMPO_MOTIVO], etapas: ETAPAS_BASE },
  { slug: "consulta-predios", rutaDirecta: "/mi-pangua/propiedades", modulo: "catastro", depto: "DCAT", modalidad: "informativo",
    nombre: "Consulta de predios y mapa catastral", descripcion: "Consulta los predios asociados a tu cuenta y su ubicación en el mapa.",
    palabras: ["mapa", "predio", "consultar", "ubicacion", "linderos", "superficie"],
    requisitos: ["Cuenta en Mi Pangua con titularidad verificada"] },

  // ---------------- REGISTRO DE LA PROPIEDAD
  { slug: "certificado-gravamenes", modulo: "registro-propiedad", depto: "DRP", modalidad: "en_linea", plazo: 5,
    nombre: "Certificado de gravámenes", descripcion: "Certifica si un inmueble tiene hipotecas, prohibiciones o embargos (emisión simulada).",
    palabras: ["gravamen", "gravamenes", "hipoteca", "embargo", "prohibicion", "certificado"],
    requisitos: ["Cédula del solicitante", "Clave catastral o datos de inscripción del inmueble"],
    campos: [CAMPO_PREDIO, { nombre: "finalidad", etiqueta: "Finalidad", tipo: "seleccion", obligatorio: true, opciones: ["Compraventa", "Crédito", "Trámite judicial", "Otro"] }],
    tasas: [{ codigo: "RP-GRAV", concepto: "Certificado de gravámenes (valor demostrativo)", monto: 10 }],
    etapas: ETAPAS_PAGO, documentoResultado: "certificado_gravamenes" },
  { slug: "certificado-historial-dominio", modulo: "registro-propiedad", depto: "DRP", modalidad: "en_linea", plazo: 5,
    nombre: "Certificado de historial de dominio", descripcion: "Historial registral autorizado de los propietarios del inmueble.",
    palabras: ["dominio", "historial", "propietarios", "registral"],
    requisitos: ["Cédula del solicitante", "Datos de inscripción del inmueble"],
    campos: [CAMPO_PREDIO], tasas: [{ codigo: "RP-DOM", concepto: "Certificado de dominio (valor demostrativo)", monto: 10 }],
    etapas: ETAPAS_PAGO },
  { slug: "inscripcion-escritura", modulo: "registro-propiedad", depto: "DRP", modalidad: "proximamente",
    nombre: "Inscripción de escrituras", descripcion: "Solicitud de inscripción de escrituras públicas. Requiere integración con el sistema registral oficial.",
    palabras: ["inscribir", "escritura", "inscripcion", "compraventa"],
    requisitos: ["Escritura pública", "Certificado de gravámenes actualizado", "Pago de impuestos de alcabala (si aplica)"] },

  // ---------------- IMPUESTOS
  { slug: "pago-impuesto-predial", rutaDirecta: "/mi-pangua/pagos", modulo: "impuestos", depto: "DFIN", modalidad: "en_linea",
    nombre: "Pago de impuesto predial", descripcion: "Consulta y paga (simulado) el impuesto predial de tus predios.",
    palabras: ["impuesto", "predial", "pagar", "pago", "deuda", "tributo"],
    requisitos: ["Cuenta en Mi Pangua con titularidad verificada"] },
  { slug: "consulta-obligaciones", rutaDirecta: "/mi-pangua/pagos", modulo: "impuestos", depto: "DFIN", modalidad: "informativo",
    nombre: "Consulta de obligaciones municipales", descripcion: "Revisa tus obligaciones pendientes, vencimientos e historial de pagos.",
    palabras: ["obligaciones", "deudas", "vencimiento", "historial pagos", "comprobante"],
    requisitos: ["Cuenta en Mi Pangua"] },
  { slug: "tasas-contribuciones", modulo: "impuestos", depto: "DFIN", modalidad: "informativo",
    nombre: "Tasas y contribuciones especiales", descripcion: "Información sobre tasas por servicios y contribuciones especiales de mejoras.",
    palabras: ["tasa", "contribucion", "mejoras", "valores"], requisitos: [] },

  // ---------------- CONSTRUCCIÓN Y URBANISMO
  { slug: "permiso-construccion", modulo: "construccion", depto: "DPU", modalidad: "en_linea", plazo: 15,
    nombre: "Permiso de construcción", descripcion: "Autorización para construir una edificación nueva en un predio.",
    palabras: ["permiso", "construccion", "construir", "edificar", "casa", "obra", "licencia"],
    requisitos: [
      "Cédula del propietario",
      "Certificado de informe de regulación urbana vigente",
      "Planos arquitectónicos firmados por profesional responsable (PDF)",
      "Planos estructurales (PDF)",
      "Comprobante de pago del impuesto predial del año en curso",
    ],
    campos: [
      CAMPO_PREDIO,
      { nombre: "tipo_obra", etiqueta: "Tipo de obra", tipo: "seleccion", obligatorio: true, opciones: ["Vivienda unifamiliar", "Vivienda multifamiliar", "Comercial", "Mixta"] },
      { nombre: "area_construir_m2", etiqueta: "Área a construir (m²)", tipo: "numero", obligatorio: true },
      { nombre: "pisos", etiqueta: "Número de pisos", tipo: "numero", obligatorio: true },
      { nombre: "profesional", etiqueta: "Profesional responsable", tipo: "texto", obligatorio: true },
      { nombre: "descripcion", etiqueta: "Descripción del proyecto", tipo: "texto_largo", obligatorio: true },
    ],
    tasas: [{ codigo: "PU-PC", concepto: "Aprobación de permiso de construcción (valor demostrativo)", monto: 45 }],
    etapas: ["borrador", "recibido", "en_revision", "observado", "pendiente_pago", "aprobado", "finalizado"],
    documentoResultado: "permiso_construccion" },
  { slug: "informe-regulacion-urbana", modulo: "construccion", depto: "DPU", modalidad: "en_linea", plazo: 5,
    nombre: "Informe de regulación urbana", descripcion: "Normas de uso y ocupación del suelo aplicables a un predio.",
    palabras: ["regulacion", "irm", "uso de suelo", "retiros", "altura", "normativa"],
    requisitos: ["Clave catastral del predio"], campos: [CAMPO_PREDIO],
    tasas: [{ codigo: "PU-IRU", concepto: "Informe de regulación urbana (valor demostrativo)", monto: 8 }], etapas: ETAPAS_PAGO },
  { slug: "consulta-uso-suelo", modulo: "construccion", depto: "DPU", modalidad: "informativo",
    nombre: "Consulta de uso de suelo", descripcion: "Consulta referencial del uso de suelo asignado a cada zona.",
    palabras: ["uso de suelo", "zonificacion", "zona"], requisitos: [] },
  { slug: "aprobacion-planos", modulo: "construccion", depto: "DPU", modalidad: "proximamente",
    nombre: "Aprobación de planos", descripcion: "Revisión y aprobación de planos arquitectónicos.", palabras: ["planos", "aprobar"],
    requisitos: ["Planos arquitectónicos", "Informe de regulación urbana"] },
  { slug: "fraccionamiento", modulo: "construccion", depto: "DPU", modalidad: "proximamente",
    nombre: "Fraccionamiento de lotes", descripcion: "Subdivisión de un predio en lotes.", palabras: ["fraccionar", "dividir", "lotizar", "subdivision"],
    requisitos: ["Levantamiento topográfico", "Escritura", "Informe de regulación urbana"] },
  { slug: "unificacion-lotes", modulo: "construccion", depto: "DPU", modalidad: "proximamente",
    nombre: "Unificación de lotes", descripcion: "Integración de dos o más predios colindantes.", palabras: ["unificar", "unir", "lotes"],
    requisitos: ["Escrituras de los predios", "Levantamiento topográfico"] },
  { slug: "propiedad-horizontal", modulo: "construccion", depto: "DPU", modalidad: "proximamente",
    nombre: "Declaratoria de propiedad horizontal", descripcion: "Régimen de propiedad horizontal para edificaciones.",
    palabras: ["propiedad horizontal", "departamentos", "alicuotas"], requisitos: ["Planos aprobados", "Cuadro de alícuotas"] },
  { slug: "permiso-remodelacion", modulo: "construccion", depto: "DPU", modalidad: "proximamente",
    nombre: "Permiso de remodelación", descripcion: "Autorización para remodelar o ampliar una construcción existente.",
    palabras: ["remodelar", "ampliar", "remodelacion", "ampliacion"], requisitos: ["Planos de la intervención", "Fotografías"] },

  // ---------------- LEGALIZACIÓN
  { slug: "regularizacion-construccion", modulo: "legalizacion", depto: "DPU", modalidad: "en_linea", plazo: 30,
    nombre: "Regularización de construcciones", descripcion: "Regulariza construcciones existentes levantadas sin permiso.",
    palabras: ["regularizar", "legalizar", "construccion", "sin permiso"],
    requisitos: ["Cédula del propietario", "Levantamiento arquitectónico de lo construido", "Fotografías", "Informe técnico de estabilidad"],
    campos: [CAMPO_PREDIO, { nombre: "anio_construccion", etiqueta: "Año aproximado de construcción", tipo: "numero", obligatorio: true }, CAMPO_MOTIVO],
    etapas: ETAPAS_BASE },
  { slug: "excedentes-superficie", modulo: "legalizacion", depto: "DCAT", modalidad: "en_linea", plazo: 30,
    nombre: "Excedentes y diferencias de superficie", descripcion: "Regulariza diferencias entre la superficie medida y la escriturada.",
    palabras: ["excedente", "diferencia", "superficie", "area", "rectificar"],
    requisitos: ["Escritura", "Levantamiento topográfico georreferenciado", "Cédula del titular"],
    campos: [CAMPO_PREDIO, { nombre: "area_medida_m2", etiqueta: "Área medida (m²)", tipo: "numero", obligatorio: true }],
    etapas: ETAPAS_BASE },
  { slug: "actualizacion-linderos", modulo: "legalizacion", depto: "DCAT", modalidad: "proximamente",
    nombre: "Actualización de linderos", descripcion: "Actualiza los linderos registrados de un predio.", palabras: ["linderos", "colindantes", "limites"],
    requisitos: ["Levantamiento topográfico", "Acta de colindantes"] },
  { slug: "regularizacion-terrenos", modulo: "legalizacion", depto: "DPU", modalidad: "informativo",
    nombre: "Información sobre regularización de terrenos", descripcion: "Orientación sobre procesos de legalización de tierras según la ordenanza aplicable.",
    palabras: ["legalizar terreno", "tierras", "posesion", "escritura"], requisitos: [] },

  // ---------------- NEGOCIOS
  { slug: "patente-municipal", modulo: "negocios", depto: "DDP", modalidad: "en_linea", plazo: 5,
    nombre: "Patente municipal (primera vez)", descripcion: "Registro de actividad económica y obtención de la patente municipal.",
    palabras: ["patente", "negocio", "emprendimiento", "local", "comercio", "abrir"],
    requisitos: ["Cédula", "RUC o RISE", "Dirección del establecimiento", "Croquis de ubicación"],
    campos: [
      { nombre: "razon_social", etiqueta: "Nombre comercial", tipo: "texto", obligatorio: true },
      { nombre: "actividad", etiqueta: "Actividad económica", tipo: "texto", obligatorio: true },
      { nombre: "direccion_local", etiqueta: "Dirección del establecimiento", tipo: "texto", obligatorio: true },
    ],
    tasas: [{ codigo: "DP-PAT", concepto: "Patente municipal (valor demostrativo)", monto: 20 }], etapas: ETAPAS_PAGO },
  { slug: "renovacion-patente", modulo: "negocios", depto: "DDP", modalidad: "proximamente",
    nombre: "Renovación de patente", descripcion: "Renovación anual de la patente municipal.", palabras: ["renovar", "patente", "anual"],
    requisitos: ["Patente anterior", "Declaración de activos"] },
  { slug: "directorio-comercial", modulo: "negocios", depto: "DDP", modalidad: "informativo",
    nombre: "Directorio comercial voluntario", descripcion: "Publica voluntariamente tu negocio en el directorio del cantón.",
    palabras: ["directorio", "publicar negocio", "vitrina"], requisitos: ["Patente vigente", "Consentimiento de publicación"] },

  // ---------------- PROYECTOS
  { slug: "ventanilla-inversiones", modulo: "proyectos", depto: "DDP", modalidad: "en_linea", plazo: 20,
    nombre: "Presentación de proyecto de inversión", descripcion: "Presenta proyectos inmobiliarios, turísticos, agrícolas, industriales, comerciales, de vivienda o alianzas público-privadas. La recepción no implica autorización ni aprobación.",
    palabras: ["inversion", "proyecto", "inmobiliario", "turistico", "agricola", "industrial", "alianza", "app"],
    requisitos: ["Descripción del proyecto", "Ubicación referencial", "Estudio de prefactibilidad o factibilidad (si existe)"],
    campos: [
      { nombre: "tipo_proyecto", etiqueta: "Tipo de proyecto", tipo: "seleccion", obligatorio: true, opciones: ["Inmobiliario", "Turístico", "Agrícola", "Industrial", "Comercial", "Vivienda", "Inversión privada", "Colaboración público-privada"] },
      { nombre: "titulo", etiqueta: "Nombre del proyecto", tipo: "texto", obligatorio: true },
      { nombre: "inversion_estimada", etiqueta: "Inversión estimada (USD)", tipo: "numero", obligatorio: true },
      { nombre: "empleos", etiqueta: "Empleos proyectados", tipo: "numero", obligatorio: true },
      { nombre: "descripcion", etiqueta: "Descripción", tipo: "texto_largo", obligatorio: true },
    ],
    etapas: ["borrador", "recibido", "en_revision", "finalizado"] },
  { slug: "solicitud-reunion", modulo: "proyectos", depto: "DDP", modalidad: "proximamente",
    nombre: "Solicitud de reunión institucional", descripcion: "Agenda una reunión técnica sobre tu proyecto.", palabras: ["reunion", "cita", "agendar"],
    requisitos: ["Proyecto registrado en la ventanilla"] },
];

export const PARROQUIAS = [
  { codigo: "PG-01", nombre: "El Corazón", tipo: "urbana", lat: -1.1338, lng: -79.0758 },
  { codigo: "PG-02", nombre: "Moraspungo", tipo: "rural", lat: -1.1795, lng: -79.2130 },
  { codigo: "PG-03", nombre: "Pinllopata", tipo: "rural", lat: -1.0410, lng: -79.0480 },
  { codigo: "PG-04", nombre: "Ramón Campaña", tipo: "rural", lat: -1.0880, lng: -79.0970 },
];

export const NOTICIAS = [
  { slug: "lanzamiento-prototipo", categoria: "Comunicado", titulo: "Presentamos el prototipo de Pangua Digital",
    resumen: "Una demostración de cómo los trámites municipales podrían realizarse en línea. Todos los datos son ficticios." },
  { slug: "jornada-catastro", categoria: "Catastro", titulo: "Jornada demostrativa de actualización catastral",
    resumen: "Ejemplo de comunicado: brigadas de actualización predial en parroquias rurales (contenido ficticio)." },
  { slug: "pago-predial", categoria: "Impuestos", titulo: "Recordatorio: impuesto predial 2026",
    resumen: "Ejemplo de recordatorio de vencimiento. En el prototipo los pagos son simulados y no se procesa dinero real." },
];

export const FAQS = [
  { modulo: null, pregunta: "¿Qué es Pangua Digital?",
    respuesta: "Es un prototipo demostrativo, propuesto por HabitatCapital, de una plataforma para realizar trámites municipales en línea. No es un servicio oficial y sus documentos no tienen validez legal." },
  { modulo: null, pregunta: "¿Cómo creo mi cuenta?",
    respuesta: "Selecciona \"Crear cuenta\", ingresa tus datos, acepta el aviso de privacidad y define una contraseña de al menos 10 caracteres con letras y números." },
  { modulo: null, pregunta: "¿Cómo consulto el estado de mi trámite?",
    respuesta: "Ingresa a Mi Pangua para ver todos tus trámites, o usa \"Consultar trámite\" con el número de expediente y el código de verificación de tu comprobante." },
  { modulo: "impuestos", pregunta: "¿Puedo pagar mis impuestos en línea?",
    respuesta: "En el prototipo puedes simular el pago del impuesto predial. No se procesa dinero real; una versión en producción requeriría integración con entidades financieras autorizadas." },
  { modulo: "construccion", pregunta: "¿Qué necesito para un permiso de construcción?",
    respuesta: "Consulta la ficha del trámite \"Permiso de construcción\": muestra requisitos, valores y plazos referenciales configurados para la demostración." },
  { modulo: null, pregunta: "¿Mis datos están protegidos?",
    respuesta: "La plataforma está diseñada con control de acceso por roles, aislamiento entre municipios y registro de auditoría. En el prototipo solo se usan datos ficticios." },
];

export type PredioSeed = { clave: string; parroquia: string; zona: "urbana" | "rural"; direccion: string; terreno: number; construccion: number;
  uso: string; lat: number; lng: number; titular?: number; titularNombre: string; avaluoTerreno: number; avaluoConstruccion: number };

export const PREDIOS: PredioSeed[] = [
  { clave: "0501-01-001-0001", parroquia: "PG-01", zona: "urbana", direccion: "Calle Demostrativa 101", terreno: 320, construccion: 140,
    uso: "Residencial", lat: -1.1332, lng: -79.0752, titular: 1, titularNombre: "María Demo Ficticia", avaluoTerreno: 18000, avaluoConstruccion: 32000 },
  { clave: "0501-01-002-0014", parroquia: "PG-01", zona: "urbana", direccion: "Av. Ejemplo y Calle Prueba", terreno: 250, construccion: 0,
    uso: "Residencial", lat: -1.1346, lng: -79.0769, titular: 1, titularNombre: "María Demo Ficticia", avaluoTerreno: 15000, avaluoConstruccion: 0 },
  { clave: "0501-01-003-0007", parroquia: "PG-01", zona: "urbana", direccion: "Pasaje Ficticio 12", terreno: 410, construccion: 220,
    uso: "Mixto", lat: -1.1325, lng: -79.0775, titular: 2, titularNombre: "Carlos Prueba Ficticio", avaluoTerreno: 24000, avaluoConstruccion: 51000 },
  { clave: "0502-02-010-0003", parroquia: "PG-02", zona: "rural", direccion: "Sector Demostrativo Alto", terreno: 15000, construccion: 90,
    uso: "Agrícola", lat: -1.1801, lng: -79.2121, titularNombre: "Titular ficticio sin cuenta", avaluoTerreno: 22000, avaluoConstruccion: 9000 },
  { clave: "0503-03-004-0021", parroquia: "PG-03", zona: "rural", direccion: "Vía de prueba km 3", terreno: 8200, construccion: 0,
    uso: "Agrícola", lat: -1.0415, lng: -79.0490, titularNombre: "Titular ficticio sin cuenta", avaluoTerreno: 9500, avaluoConstruccion: 0 },
  { clave: "0504-04-006-0002", parroquia: "PG-04", zona: "rural", direccion: "Comunidad Ejemplo", terreno: 5400, construccion: 120,
    uso: "Turístico", lat: -1.0877, lng: -79.0962, titularNombre: "Titular ficticio sin cuenta", avaluoTerreno: 12000, avaluoConstruccion: 15000 },
];

/** Polígono rectangular aproximado alrededor de un centro (solo para la demo). */
export function poligonoDemo(lat: number, lng: number, areaM2: number) {
  const lado = Math.sqrt(areaM2);
  const dLat = lado / 2 / 111_320;
  const dLng = lado / 2 / (111_320 * Math.cos((lat * Math.PI) / 180));
  return {
    type: "Polygon",
    coordinates: [[
      [lng - dLng, lat - dLat], [lng + dLng, lat - dLat], [lng + dLng, lat + dLat], [lng - dLng, lat + dLat], [lng - dLng, lat - dLat],
    ]],
  };
}
