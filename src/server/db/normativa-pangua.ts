/**
 * NORMATIVA DE REFERENCIA DEL CANTÓN PANGUA (solo para el municipio piloto).
 *
 * Requisitos, tasas, vigencias y áreas mínimas tomados de ordenanzas PÚBLICAS del GAD Municipal
 * de Pangua (copias en docs/normativa/fuentes/). Se usan como REFERENCIA para que la demostración
 * sea realista: la plataforma sigue siendo un prototipo sin validez legal, los cálculos son una
 * interpretación técnica no validada por el GAD y la liquidación oficial corresponde al municipio.
 * Detalle, artículos y supuestos: docs/normativa-pangua.md.
 *
 * Fuentes:
 *  - ORD-11: Ordenanza N.º 11, sustitutiva de tasas por servicios técnicos y administrativos (sancionada 17-oct-2024).
 *  - ORD-26: Ordenanza N.º 26, integral que regula y controla las edificaciones y construcciones (sancionada 11-nov-2025).
 *  - ORD-FRAC: Ordenanza sustitutiva que regula la aprobación de fraccionamientos, urbanizaciones,
 *    lotizaciones, reestructuraciones e integración de lotes (sancionada 11-nov-2025).
 */
import type { TramiteSeed } from "./seed-data";

/**
 * Salario Básico Unificado usado para convertir los porcentajes de las ordenanzas a dólares.
 * Valor referencial 2026 (USD 482); actualizar cada año con el acuerdo ministerial vigente.
 */
export const SBU_REFERENCIAL = { anio: 2026, valor: 482 } as const;

/** Convierte un porcentaje del SBU a USD (2 decimales para montos fijos, 4 para valores unitarios). */
export const sbu = (porcentaje: number, decimales = 2) => Number(((SBU_REFERENCIAL.valor * porcentaje) / 100).toFixed(decimales));

const ORD_11 = "Ordenanza N.º 11 de tasas por servicios técnicos y administrativos (2024)";
const ORD_26 = "Ordenanza N.º 26 de edificaciones y construcciones (2025)";
const ORD_FRAC = "Ordenanza de fraccionamientos, urbanizaciones, lotizaciones e integración de lotes (2025)";

export const FUENTES_NORMATIVAS = [
  { codigo: "ORD-11", titulo: ORD_11, sancion: "2024-10-17", archivo: "ordenanza-tasas-servicios-administrativos.pdf",
    usado: "Valores de formularios (art. 11) y tasas de planificación: aprobación de planos, permisos de construcción, IRM, mediciones, fraccionamientos, unificación y registro profesional (art. 12); exenciones (art. 13)." },
  { codigo: "ORD-26", titulo: ORD_26, sancion: "2025-11-11", archivo: "ordenanza-construcciones.pdf",
    usado: "Licencias urbanísticas menores y mayores (arts. 5–13), vigencias (arts. 10 y 27), renovación (arts. 21–23), habitabilidad (arts. 28–29), garantía del 2,5 % (arts. 31–34), IPRUS (arts. 35–39), registro profesional (arts. 40–42), demoliciones (art. 44) y sanciones (arts. 54–59)." },
  { codigo: "ORD-FRAC", titulo: ORD_FRAC, sancion: "2025-11-11", archivo: "ordenanza-fraccionamientos.pdf",
    usado: "Tipos de fraccionamiento (arts. 9, 34, 35, 38, 44), requisitos (arts. 10, 36, 46, 49, 62), procedimiento (arts. 11, 37, 63), áreas mínimas (arts. 51 y 53), áreas verdes del 15 % (art. 17) y sanciones (art. 72)." },
] as const;

type Ajuste = Partial<Omit<TramiteSeed, "slug" | "modulo" | "depto">> & { normativa: string };

const CEDULA = "Cédula de identidad y certificado de votación del propietario (o autorización y cédula de quien realiza el trámite)";
const NO_ADEUDAR = "Certificado de no adeudar al GAD Municipal de Pangua";
const ESCRITURA = "Copia de la escritura inscrita en el Registro de la Propiedad";
const GRAVAMENES = "Certificado de gravámenes actualizado";
const PREDIAL = "Comprobante de pago del impuesto predial del año vigente";
const IPRUS = "Informe Predial de Regulaciones de Uso del Suelo (IPRUS) actualizado";
const RIESGOS = "Certificado de no encontrarse en zona de riesgo (Unidad de Gestión de Riesgos)";
const ETAPAS_REVISION = ["borrador", "recibido", "en_revision", "observado", "pendiente_pago", "aprobado", "finalizado"];

/** Ajustes sobre el catálogo base, aplicados solo al municipio de Pangua. */
export const AJUSTES_PANGUA: Record<string, Ajuste> = {
  "permiso-construccion": {
    nombre: "Permiso de construcción (obra mayor, más de 40 m²)",
    descripcion: "Licencia urbanística para intervenciones constructivas mayores: obra nueva, reconstrucción o remodelación de más de 40 m². Vigencia de hasta un año; al terminar la obra se solicita el permiso de habitabilidad. Además de las tasas, se entrega una garantía del 2,5 % del valor de la obra, devuelta con la habitabilidad.",
    palabras: ["permiso", "construccion", "construir", "edificar", "casa", "obra", "licencia", "mayor", "planos"],
    requisitos: [
      CEDULA,
      NO_ADEUDAR,
      IPRUS,
      ESCRITURA,
      GRAVAMENES,
      PREDIAL,
      "Planos arquitectónicos y estructurales georreferenciados, firmados por profesionales registrados en el GAD (PDF)",
      "Proyecto o memoria técnica suscrita por los profesionales",
      "Estudio geotécnico y de mecánica de suelos (NEC)",
      RIESGOS,
      "Informe de factibilidad de servicios básicos (Dirección de Obras Públicas)",
      "Cronograma tentativo de ejecución de obra",
      "Formulario de estadísticas de edificaciones del INEC del año vigente",
      "Certificado, registro o licencia ambiental (si aplica)",
      "Planos contra incendios aprobados por el Cuerpo de Bomberos (si aplica)",
    ],
    campos: [
      { nombre: "predio", etiqueta: "Predio (clave catastral)", tipo: "predio", obligatorio: true },
      { nombre: "tipo_obra", etiqueta: "Tipo de obra", tipo: "seleccion", obligatorio: true, opciones: ["Vivienda unifamiliar", "Vivienda multifamiliar", "Comercial", "Mixta"] },
      { nombre: "area_construir_m2", etiqueta: "Área a construir (m²)", tipo: "numero", obligatorio: true, ayuda: "Más de 40 m². Para 40 m² o menos corresponde la licencia para intervenciones constructivas menores." },
      { nombre: "pisos", etiqueta: "Número de pisos", tipo: "numero", obligatorio: true },
      { nombre: "profesional", etiqueta: "Profesional responsable", tipo: "texto", obligatorio: true, ayuda: "Arquitecto o ingeniero civil con registro profesional municipal vigente." },
      { nombre: "descripcion", etiqueta: "Descripción del proyecto", tipo: "texto_largo", obligatorio: true },
    ],
    tasas: [
      { codigo: "PC-FORM-UNICO", concepto: "Formulario único de solicitud de trámite", monto: 3, baseLegal: `${ORD_11}, art. 11` },
      { codigo: "PC-FORM-PLANOS", concepto: "Formulario de aprobación de planos y permiso de construcción", monto: 10, baseLegal: `${ORD_11}, art. 11 c)` },
      { codigo: "PC-PLANOS-ARQ", concepto: "Aprobación de planos arquitectónicos", monto: 0, valorUnitario: sbu(0.13, 4), campoBase: "area_construir_m2",
        formula: "0,13 % del SBU por m²", baseLegal: `${ORD_11}, art. 12 c) 1` },
      { codigo: "PC-PLANOS-EST", concepto: "Aprobación de planos estructurales", monto: 0, valorUnitario: sbu(0.07, 4), campoBase: "area_construir_m2",
        formula: "0,07 % del SBU por m²", baseLegal: `${ORD_11}, art. 12 c) 1` },
      { codigo: "PC-PERMISO-MAYOR", concepto: "Permiso de construcción mayor", monto: 0, valorUnitario: sbu(0.13, 4), campoBase: "area_construir_m2",
        formula: "0,13 % del SBU por m²", baseLegal: `${ORD_11}, art. 12 c) 2` },
    ],
    etapas: ETAPAS_REVISION,
    normativa: `${ORD_26}, arts. 11–13, 27 y 31–33; ${ORD_11}, arts. 11–12`,
  },

  "permiso-remodelacion": {
    nombre: "Permiso de obra menor (hasta 40 m², cerramientos y reparaciones)",
    descripcion: "Licencia urbanística para intervenciones constructivas menores: edificación nueva o ampliación de hasta 40 m² (una sola vez), cerramientos, reparaciones sin cambio de uso, demoliciones y mantenimiento. Vigencia máxima de 180 días.",
    modalidad: "en_linea", plazo: 10,
    palabras: ["remodelar", "ampliar", "remodelacion", "ampliacion", "cerramiento", "reparacion", "menor", "mantenimiento", "demolicion"],
    requisitos: [
      CEDULA,
      NO_ADEUDAR,
      IPRUS,
      ESCRITURA,
      GRAVAMENES,
      PREDIAL,
      RIESGOS,
      "Formulario de estadísticas de edificaciones del INEC del año vigente",
      "Cronograma tentativo con fechas de inicio y fin de obra",
      "Planos firmados por profesional competente (si es edificación nueva o ampliación)",
      "Metodología técnica de demolición (si aplica)",
    ],
    campos: [
      { nombre: "predio", etiqueta: "Predio (clave catastral)", tipo: "predio", obligatorio: true },
      { nombre: "tipo_intervencion", etiqueta: "Tipo de intervención", tipo: "seleccion", obligatorio: true,
        opciones: ["Edificación nueva o ampliación (hasta 40 m²)", "Cerramiento", "Modificación o reparación", "Demolición", "Mantenimiento o adecuación"] },
      { nombre: "area_m2", etiqueta: "Área de la intervención (m²)", tipo: "numero", obligatorio: true },
      { nombre: "descripcion", etiqueta: "Descripción de los trabajos", tipo: "texto_largo", obligatorio: true },
    ],
    tasas: [
      { codigo: "PM-FORM-UNICO", concepto: "Formulario único de solicitud de trámite", monto: 3, baseLegal: `${ORD_11}, art. 11` },
      { codigo: "PM-FORM-TRABAJOS", concepto: "Formulario de permiso de trabajos varios", monto: 3, baseLegal: `${ORD_11}, arts. 10 c) y 11` },
      { codigo: "PM-PERMISO-MENOR", concepto: "Permiso de construcción menor (obras de carácter permanente)", monto: sbu(3),
        formula: "3 % del SBU", baseLegal: `${ORD_11}, art. 12 c) 3` },
    ],
    etapas: ETAPAS_REVISION,
    normativa: `${ORD_26}, arts. 5–10; ${ORD_11}, arts. 11–12`,
  },

  "informe-regulacion-urbana": {
    nombre: "Informe Predial de Regulaciones de Uso del Suelo (IPRUS)",
    descripcion: "También conocido como línea de fábrica o informe de regulación municipal: zonificación, lote y frente mínimos, COS, retiros, altura y afectaciones del predio según el PUGS. Vigencia de un año calendario, salvo aclaratoria o traspaso de dominio.",
    palabras: ["regulacion", "irm", "iprus", "linea de fabrica", "uso de suelo", "retiros", "altura", "cos", "zonificacion"],
    requisitos: [
      "Clave catastral del predio",
      CEDULA,
      NO_ADEUDAR,
      "Certificado del Registro de la Propiedad actualizado",
      "Copia de la escritura inscrita y catastrada",
      PREDIAL,
      "Levantamiento topográfico georreferenciado (si el predio no está en la cartografía municipal)",
    ],
    tasas: [
      { codigo: "IR-FORM-UNICO", concepto: "Formulario único de solicitud de trámite", monto: 3, baseLegal: `${ORD_11}, art. 11` },
      { codigo: "IR-URBANO", concepto: "Informe de regulación municipal — predio urbano", monto: sbu(10), zona: "urbana", formula: "10 % del SBU", baseLegal: `${ORD_11}, art. 12 c) 4` },
      { codigo: "IR-RURAL", concepto: "Informe de regulación municipal — predio rural", monto: sbu(8), zona: "rural", formula: "8 % del SBU", baseLegal: `${ORD_11}, art. 12 c) 4` },
    ],
    normativa: `${ORD_26}, arts. 35–39; ${ORD_11}, art. 12 c) 4`,
  },

  fraccionamiento: {
    nombre: "Fraccionamiento, subdivisión o partición de predios",
    descripcion: "División de un predio en 2 a 10 lotes. Áreas mínimas: subdivisión urbana según el PUGS (80, 150 o 240 m²); fraccionamiento rural 500 m² y 15 m de frente; subdivisión rural 200 m² y 10 m; fraccionamiento agrícola 2.500 m². En particiones hereditarias el lote puede ser menor (urbano 60 m², rural 80 m², agrícola 800 m²). Más de 10 lotes es urbanización o lotización y la aprueba el Concejo Municipal.",
    modalidad: "en_linea", plazo: 30,
    palabras: ["fraccionar", "dividir", "lotizar", "subdivision", "fraccionamiento", "particion", "herencia", "lotes", "desmembrar"],
    requisitos: [
      CEDULA,
      NO_ADEUDAR,
      IPRUS,
      ESCRITURA,
      GRAVAMENES,
      "Planos georreferenciados con la propuesta de división y cuadro de áreas, firmados por profesional registrado en el GAD (PDF)",
      "Certificado de factibilidad de servicios básicos (Unidad de Agua Potable y Alcantarillado)",
      "Certificado de riesgos (Unidad de Gestión de Riesgos)",
      "Copia del carnet de registro municipal del profesional responsable",
      "Cronograma valorado de obras de infraestructura (si se proyectan vías)",
      "Posesión efectiva certificada (si es partición extrajudicial)",
    ],
    campos: [
      { nombre: "predio", etiqueta: "Predio (clave catastral)", tipo: "predio", obligatorio: true },
      { nombre: "tipo_fraccionamiento", etiqueta: "Tipo", tipo: "seleccion", obligatorio: true,
        opciones: ["Subdivisión urbana (2 a 10 lotes)", "Fraccionamiento rural", "Subdivisión rural", "Fraccionamiento agrícola", "Partición extrajudicial"] },
      { nombre: "lotes", etiqueta: "Número de lotes resultantes", tipo: "numero", obligatorio: true, ayuda: "Entre 2 y 10. Para más de 10 lotes corresponde urbanización o lotización." },
      { nombre: "descripcion", etiqueta: "Descripción de la propuesta", tipo: "texto_largo", obligatorio: true },
    ],
    tasas: [
      { codigo: "FR-FORM-UNICO", concepto: "Formulario único de solicitud de trámite", monto: 3, baseLegal: `${ORD_11}, art. 11` },
      { codigo: "FR-FORM-PLANOS", concepto: "Formulario de aprobación de planos y subdivisiones", monto: 3, baseLegal: `${ORD_11}, arts. 10 d) y 11` },
      { codigo: "FR-URBANO", concepto: "Fraccionamiento en zona urbana, por lote", monto: 0, valorUnitario: sbu(12, 4), campoBase: "lotes", zona: "urbana",
        formula: "12 % del SBU por lote", baseLegal: `${ORD_11}, art. 12 c) 8 d)` },
      { codigo: "FR-RURAL", concepto: "Fraccionamiento en zona rural, por lote", monto: 0, valorUnitario: sbu(8, 4), campoBase: "lotes", zona: "rural",
        formula: "8 % del SBU por lote", baseLegal: `${ORD_11}, art. 12 c) 8 c)` },
    ],
    etapas: ETAPAS_REVISION,
    normativa: `${ORD_FRAC}, arts. 9–11, 34–37, 44–49, 51 y 53; ${ORD_11}, art. 12 c) 8`,
  },

  "unificacion-lotes": {
    nombre: "Integración o unificación de lotes",
    descripcion: "Consolidación voluntaria de dos o más lotes colindantes en uno mayor. Requiere informes de Planificación y Sindicatura y resolución del Concejo Municipal.",
    requisitos: [
      "Solicitud de los propietarios dirigida al Ejecutivo",
      "Escrituras y certificados del Registro de la Propiedad de los predios",
      "Cédulas y certificados de votación de los propietarios",
      IPRUS,
      "Pago del impuesto predial del año en curso de cada predio",
      NO_ADEUDAR,
      "Levantamiento planimétrico con la propuesta de unificación, firmado por el propietario, cada colindante y un profesional registrado",
    ],
    tasas: [
      { codigo: "UL-LOTE", concepto: "Unificación de lotes, por lote integrado", monto: 0, valorUnitario: sbu(15, 4), campoBase: "lotes",
        formula: "15 % del SBU por lote", baseLegal: `${ORD_11}, art. 12 c) 8 e)` },
    ],
    normativa: `${ORD_FRAC}, arts. 60–63; ${ORD_11}, art. 12 c) 8 e)`,
  },

  "aprobacion-planos": {
    descripcion: "La aprobación de planos se tramita dentro de la licencia para intervenciones constructivas mayores. Los planos modificatorios y ampliatorios tienen tasas propias por m².",
    tasas: [
      { codigo: "AP-MODIFICATORIOS", concepto: "Planos modificatorios", monto: 0, valorUnitario: sbu(0.04, 4), campoBase: "area_m2", formula: "0,04 % del SBU por m²", baseLegal: `${ORD_11}, art. 12 c) 1` },
      { codigo: "AP-AMPLIATORIOS", concepto: "Planos ampliatorios", monto: 0, valorUnitario: sbu(0.1, 4), campoBase: "area_m2", formula: "0,10 % del SBU por m²", baseLegal: `${ORD_11}, art. 12 c) 1` },
    ],
    normativa: `${ORD_11}, art. 12 c) 1`,
  },
};

/** Trámites adicionales que solo existen en Pangua. */
export const TRAMITES_EXTRA_PANGUA: (TramiteSeed & { normativa: string })[] = [
  { slug: "registro-profesional", modulo: "construccion", depto: "DPU", modalidad: "informativo", plazo: 8,
    nombre: "Registro profesional municipal",
    descripcion: "Habilita a arquitectos e ingenieros para firmar planos y proyectos en el cantón. Vigencia de un año; la renovación pide solo solicitud, formulario, cédula y certificado de no adeudar. Firmas exigidas: 1 piso, arquitecto; 2 pisos, arquitecto e ingeniero civil; 3 o más, además los ingenieros de cada especialidad.",
    palabras: ["registro profesional", "arquitecto", "ingeniero", "carnet", "profesional"],
    requisitos: [
      "Solicitud firmada por el profesional dirigida al Ejecutivo",
      "Formulario único de solicitud de trámite",
      "Cédula y certificado de votación",
      NO_ADEUDAR,
      "Copia a color del título profesional",
      "Constancia de registro del título en la SENESCYT",
      "Copia del pago de la patente municipal",
      "Fotografía tamaño carnet a color",
    ],
    tasas: [{ codigo: "RPM-REGISTRO", concepto: "Registro municipal profesional", monto: sbu(10), formula: "10 % del SBU", baseLegal: `${ORD_11}, art. 12 c) 13` }],
    normativa: `${ORD_26}, arts. 40–43; ${ORD_FRAC}, arts. 65–67; ${ORD_11}, art. 12 c) 13` },
  { slug: "permiso-habitabilidad", modulo: "construccion", depto: "DPU", modalidad: "informativo",
    nombre: "Permiso de habitabilidad",
    descripcion: "Se emite al terminar una obra con licencia mayor, tras la inspección final que verifica planos y normas. Exige al menos el 80 % de la obra (enlucidos, pisos e instalaciones); desde su emisión hay 90 días para completar el 100 %. Con él se devuelve la garantía y la edificación se registra en el catastro.",
    palabras: ["habitabilidad", "terminar obra", "inspeccion final", "garantia", "devolucion"],
    requisitos: ["Permiso de construcción de obra mayor (licencia urbanística)", "Informe final del director técnico de obra"],
    normativa: `${ORD_26}, arts. 28–30 y 34` },
];

/** Fragmentos normativos para PANGUA IA (base de conocimiento validada, con su fuente). */
export const CONOCIMIENTO_PANGUA: { titulo: string; contenido: string; fuente: string; ruta: string; etiquetas: string[] }[] = [
  { titulo: "¿Licencia menor o mayor?",
    contenido: "Hasta 40 m² de edificación nueva o ampliación (una sola vez), cerramientos, reparaciones sin cambio de uso, demoliciones y mantenimiento son intervenciones constructivas menores (vigencia 180 días). Más de 40 m² de obra nueva, reconstrucción o remodelación es intervención mayor (vigencia de hasta un año, renovable pagando el 50 % del valor original).",
    fuente: `${ORD_26}, arts. 5, 10, 11, 21–23 y 27`, ruta: "/tramites/permiso-construccion", etiquetas: ["licencia", "permiso", "menor", "mayor", "40", "vigencia", "renovacion"] },
  { titulo: "Garantía de construcción",
    contenido: "Para la licencia mayor se entrega una garantía del 2,5 % del valor total de la obra, que se devuelve cuando la edificación está concluida y tiene permiso de habitabilidad. Las obras sin aprobación de planos no requieren garantía.",
    fuente: `${ORD_26}, arts. 31–34`, ruta: "/tramites/permiso-habitabilidad", etiquetas: ["garantia", "deposito", "devolucion", "2,5"] },
  { titulo: "Áreas mínimas para fraccionar",
    contenido: "Fraccionamiento rural: 500 m² y frente de 15 m. Subdivisión rural y lotización rural: 200 m² y frente de 10 m. Fraccionamiento agrícola: 2.500 m². Subdivisión urbana: según el polígono del PUGS (80, 150 o 240 m²). En particiones judiciales o extrajudiciales: urbano 60 m² (frente 6 m), rural 80 m² (frente 8 m), agrícola 800 m² (frente 15 m).",
    fuente: `${ORD_FRAC}, arts. 34, 35, 51 y 53`, ruta: "/tramites/fraccionamiento", etiquetas: ["area minima", "lote minimo", "frente", "fraccionar", "subdividir", "herencia", "particion"] },
  { titulo: "Urbanizaciones y áreas verdes",
    contenido: "Dividir en más de 10 lotes es urbanización (suelo urbano o de expansión) o lotización rural. Se aprueba primero un anteproyecto (vigencia de seis meses) y luego el proyecto definitivo por ordenanza del Concejo. Debe destinarse al menos el 15 % del área útil a áreas verdes, recreativas y equipamiento comunal, y las obras de infraestructura se garantizan al 100 %.",
    fuente: `${ORD_FRAC}, arts. 13, 17–22`, ruta: "/tramites/fraccionamiento", etiquetas: ["urbanizacion", "lotizacion", "areas verdes", "15", "anteproyecto"] },
  { titulo: "Vigencia del IPRUS (línea de fábrica)",
    contenido: "El Informe Predial de Regulaciones de Uso del Suelo dura un año calendario, salvo aclaratoria o traspaso de dominio. Si la superficie de la escritura no coincide con la del catastro, primero se regulariza el predio. Altura mínima libre: 2,50 m en vivienda y 3,00 m en comercio y otros usos.",
    fuente: `${ORD_26}, arts. 36, 37 y 39`, ruta: "/tramites/informe-regulacion-urbana", etiquetas: ["iprus", "linea de fabrica", "vigencia", "altura", "irm"] },
  { titulo: "Multa por construir sin licencia",
    contenido: "Construir sin licencia es una infracción leve cuya multa es 50 SBU × factor por m² × área construida: 0,0003 hasta 120 m², 0,0004 de 121 a 240 m², 0,0005 de 241 a 500 m² y 0,0006 de 501 a 1.000 m²; sobre 1.000 m² se aplica el máximo. Con licencia caducada, 1 SBU; exceder lo aprobado, 3 SBU. Las infracciones graves, como edificar en zonas de protección o exceder la altura, van de 50 a 100 SBU.",
    fuente: `${ORD_26}, arts. 54, 55, 58 y 59`, ruta: "/tramites/regularizacion-construccion", etiquetas: ["multa", "sancion", "sin permiso", "sin licencia", "infraccion"] },
  { titulo: "Descuentos y exenciones en tasas",
    contenido: "Están exentos de las tasas por servicios técnicos y administrativos las instituciones públicas y entidades sin fines de lucro, los proyectos en convenio con el GAD y los beneficiarios del bono de desarrollo humano. Los adultos mayores y las personas con discapacidad tienen un 50 % de descuento. Todo trámite requiere el certificado de no adeudar al municipio.",
    fuente: `${ORD_11}, art. 13 y disposición general primera`, ruta: "/normativa", etiquetas: ["exencion", "descuento", "adulto mayor", "discapacidad", "bono", "no adeudar"] },
  { titulo: "Mediciones y verificaciones topográficas",
    contenido: "La medición con equipo municipal cuesta según el área: hasta 2.000 m², 30 % del SBU en zona urbana y 22 % en rural; de 2.001 a 5.000 m², 38 % y 35 %; de 5.001 a 10.000 m², 48 % y 45 %. La verificación de un lote de hasta 10.000 m² cuesta 12 % (urbano) u 8 % (rural) del SBU. No incluye la movilización y vale un año para transferencias y construcción.",
    fuente: `${ORD_11}, art. 12 c) 7`, ruta: "/normativa", etiquetas: ["medicion", "verificacion", "topografia", "gps", "levantamiento"] },
];
