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
 *  - ORD-FRAC: Ordenanza N.º 25, sustitutiva que regula la aprobación de fraccionamientos, urbanizaciones,
 *    lotizaciones, reestructuraciones e integración de lotes (sancionada 11-nov-2025).
 *  - ORD-31 / ORD-30 (+ reforma N.º 33): impuesto predial urbano y rural, bienio 2026–2027.
 *  - ORD-20: tasa anual de seguridad ciudadana (2025). ORD-13: pliego tarifario de agua potable (2025).
 *  - ORD-152: Registro de la Propiedad y Mercantil, tabla de aranceles (2021).
 *  - ORD-14: PDOT y PUGS 2023–2027 (ordenanza de aprobación; los anexos con mapas y tablas no están disponibles).
 * Los cálculos con tablas por tramos están en src/lib/calculos-pangua.ts.
 */
import { liquidarPredial } from "@/lib/calculos-pangua";
import { ID, type TramiteSeed } from "./seed-data";

/**
 * Salario Básico Unificado usado para convertir los porcentajes de las ordenanzas a dólares.
 * Valor referencial 2026 (USD 482); actualizar cada año con el acuerdo ministerial vigente.
 */
export const SBU_REFERENCIAL = { anio: 2026, valor: 482 } as const;

/** Convierte un porcentaje del SBU a USD (2 decimales para montos fijos, 4 para valores unitarios). */
export const sbu = (porcentaje: number, decimales = 2) => Number(((SBU_REFERENCIAL.valor * porcentaje) / 100).toFixed(decimales));

const ORD_11 = "Ordenanza N.º 11 de tasas por servicios técnicos y administrativos (2024)";
const ORD_26 = "Ordenanza N.º 26 de edificaciones y construcciones (2025)";
const ORD_FRAC = "Ordenanza N.º 25 de fraccionamientos, urbanizaciones, lotizaciones e integración de lotes (2025)";
const ORD_31 = "Ordenanza N.º 31 del impuesto predial urbano, bienio 2026–2027";
const ORD_30 = "Ordenanza N.º 30 del impuesto predial rural, bienio 2026–2027";
const ORD_20 = "Ordenanza N.º 20 de la tasa anual de seguridad ciudadana (2025)";
const ORD_13 = "Ordenanza N.º 13 que reforma el art. 49 de la ordenanza de agua potable y alcantarillado (2025)";
const ORD_152 = "Ordenanza N.º 152 del Registro de la Propiedad y Mercantil (2021)";
const ORD_14 = "Ordenanza N.º 14 del PDOT 2023–2027 y PUGS 2020–2032";

export const FUENTES_NORMATIVAS = [
  { codigo: "ORD-11", titulo: ORD_11, sancion: "2024-10-17", archivo: "ordenanza-tasas-servicios-administrativos.pdf",
    usado: "Valores de formularios (art. 11) y tasas de planificación: aprobación de planos, permisos de construcción, IRM, mediciones, fraccionamientos, unificación y registro profesional (art. 12); exenciones (art. 13)." },
  { codigo: "ORD-26", titulo: ORD_26, sancion: "2025-11-11", archivo: "ordenanza-construcciones.pdf",
    usado: "Licencias urbanísticas menores y mayores (arts. 5–13), vigencias (arts. 10 y 27), renovación (arts. 21–23), habitabilidad (arts. 28–29), garantía del 2,5 % (arts. 31–34), IPRUS (arts. 35–39), registro profesional (arts. 40–42), demoliciones (art. 44) y sanciones (arts. 54–59)." },
  { codigo: "ORD-FRAC", titulo: ORD_FRAC, sancion: "2025-11-11", archivo: "ordenanza-fraccionamientos.pdf",
    usado: "Tipos de fraccionamiento (arts. 9, 34, 35, 38, 44), requisitos (arts. 10, 36, 46, 49, 62), procedimiento (arts. 11, 37, 63), áreas mínimas (arts. 51 y 53), áreas verdes del 15 % (art. 17) y sanciones (art. 72)." },
  { codigo: "ORD-31", titulo: ORD_31, sancion: "2025-12-17", archivo: "ordenanza-predial-urbano-2026-2027.pdf",
    usado: "Tarifa de 1,60 por mil y USD 4 de servicios administrativos (arts. 18 y 20), exenciones (art. 23), vencimiento (art. 27), descuentos por pronto pago (art. 28), certificaciones (art. 36) y obligación de catastrar transferencias en 30 días (art. 37)." },
  { codigo: "ORD-30", titulo: ORD_30, sancion: "2025-12-17", archivo: "ordenanza-predial-rural-2026-2027.pdf",
    usado: "Tabla de alícuotas por avalúo (art. 18), tributos adicionales: mantenimiento catastral, servicios administrativos y bomberos (art. 19), exenciones (art. 20), pago en dos dividendos (art. 33) e interés de mora (art. 35). La reforma N.º 33 (archivo ordenanza-reformatoria-rural-2026.pdf) solo cambia la matriz de valor del suelo." },
  { codigo: "ORD-20", titulo: ORD_20, sancion: "2025-08-12", archivo: "ordenanza-tasa-seguridad-ciudadana.pdf",
    usado: "Tasa de 1 por 10.000 del avalúo, incluida en la carta de pago predial y sin descuentos (arts. 6–8); 1 por mil del patrimonio con la patente (arts. 9–11); exención por doble tributación (art. 12)." },
  { codigo: "ORD-13", titulo: ORD_13, sancion: "2025-03-20", archivo: "ordenanza-agua-potable-art-49.pdf",
    usado: "Categorías residencial, comercial, industrial y pública, y pliego tarifario por rangos de consumo (art. 49)." },
  { codigo: "ORD-152", titulo: ORD_152, sancion: "2021-11-24", archivo: "ordenanza-registro-propiedad.pdf",
    usado: "Tabla de aranceles por cuantía (art. 33), otros registros e hipotecas (art. 34), certificados y valores fijos (art. 35), protocolizaciones, unificación y actualización de superficie (arts. 37, 41 y 43). Documento escaneado: leído con OCR y tablas comprobadas contra la imagen." },
  { codigo: "ORD-14", titulo: ORD_14, sancion: "2025-03-28", archivo: "ordenanza-pdot-pugs-2023-2027.pdf",
    usado: "Objetivos y estructura del PDOT, componentes del PUGS y planes urbanísticos complementarios. Los anexos con polígonos de intervención, mapas y determinantes (lote mínimo, COS, alturas) no están en el archivo." },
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

  "certificado-catastral": {
    nombre: "Certificado de avalúos y catastros",
    descripcion: "Certifica los datos catastrales y el avalúo del suelo y las edificaciones vigentes para el bienio 2026–2027. No reconoce ni otorga titularidad: solo expresa lo que consta en el catastro. Se entrega en 8 días laborables si los datos están actualizados y no se requiere inspección de campo.",
    plazo: 8,
    requisitos: [
      "Cédula de identidad del titular o autorización del titular",
      "Clave catastral del predio",
      "Certificado actualizado del Registro de la Propiedad del cantón Pangua",
      NO_ADEUDAR,
    ],
    normativa: `${ORD_31}, art. 36`,
  },

  "certificado-gravamenes": {
    tasas: [{ codigo: "RP-GRAV", concepto: "Certificado de gravámenes", monto: 10, baseLegal: `${ORD_152}, art. 35 c)` }],
    descripcion: "Certifica si un inmueble tiene hipotecas, prohibiciones o embargos (emisión simulada). Arancel de USD 10; a los aranceles del Registro no se suman las tasas por servicios técnicos y administrativos.",
    normativa: `${ORD_152}, arts. 35 c), 45 y 46`,
  },

  "certificado-historial-dominio": {
    tasas: [{ codigo: "RP-DOM", concepto: "Certificado de historial de dominio", monto: 10, baseLegal: `${ORD_152}, art. 35 c)` }],
    normativa: `${ORD_152}, art. 35 c)`,
  },

  "inscripcion-escritura": {
    descripcion: "Inscripción de compraventas, adjudicaciones, donaciones, particiones y otros actos que transfieren dominio. El arancel depende de la cuantía del acto (tabla del art. 33); si la cuantía es indeterminada se usa el avalúo municipal. Por ejemplo, USD 80 hasta USD 10.000 y USD 130 + 0,55 % del excedente entre USD 20.000 y 30.000. Después de inscribir, el nuevo propietario debe catastrar el predio en 30 días.",
    requisitos: ["Escritura pública", "Certificado de gravámenes actualizado", "Pago de los impuestos de alcabala y plusvalía (si aplica)", "Cédula del compareciente"],
    normativa: `${ORD_152}, arts. 33, 34 d) y e) y 38; ${ORD_31}, art. 37`,
  },

  "pago-impuesto-predial": {
    descripcion: "Consulta y paga (simulado) el impuesto predial de tus predios. En 2026 la carta de pago suma el impuesto (urbano 1,60 por mil; rural por tramos), USD 4 de servicios administrativos, la tasa de seguridad ciudadana y, en predios rurales, bomberos y mantenimiento catastral. Vence el 31 de diciembre; en predios urbanos hay descuento del 10 % al 1 % si pagas entre enero y junio.",
    normativa: `${ORD_31}, arts. 18, 20, 27 y 28; ${ORD_30}, arts. 18, 19 y 33; ${ORD_20}, arts. 7 y 8`,
  },

  "patente-municipal": {
    campos: [
      { nombre: "razon_social", etiqueta: "Nombre comercial", tipo: "texto", obligatorio: true },
      { nombre: "actividad", etiqueta: "Actividad económica", tipo: "texto", obligatorio: true },
      { nombre: "direccion_local", etiqueta: "Dirección del establecimiento", tipo: "texto", obligatorio: true },
      { nombre: "patrimonio", etiqueta: "Patrimonio invertido en la actividad (USD)", tipo: "numero", obligatorio: true,
        ayuda: "Base de la tasa anual de seguridad ciudadana: 1 por mil del patrimonio declarado." },
    ],
    tasas: [
      { codigo: "DP-PAT", concepto: "Patente municipal (valor demostrativo)", monto: 20 },
      { codigo: "DP-SEG", concepto: "Tasa anual de seguridad ciudadana (1 por mil del patrimonio)", monto: 0, valorUnitario: 0.001, campoBase: "patrimonio",
        formula: "1 por mil del patrimonio", baseLegal: `${ORD_20}, arts. 9–11` },
    ],
    normativa: `${ORD_20}, arts. 9–12 (el valor de la patente sigue siendo demostrativo)`,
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
  { slug: "certificado-bienes", modulo: "registro-propiedad", depto: "DRP", modalidad: "informativo", plazo: 5,
    nombre: "Certificado de poseer o no poseer bienes",
    descripcion: "Certifica si una persona tiene o no inmuebles inscritos en el Registro de la Propiedad del cantón. Arancel de USD 10. Si lo pide un abogado por escrito, adjunta copia de la credencial y de la cédula del propietario.",
    palabras: ["no poseer bienes", "poseer bienes", "certificado de bienes", "propiedades a mi nombre"],
    requisitos: ["Cédula del solicitante (o de la persona consultada, con autorización)", "Solicitud del trámite"],
    tasas: [{ codigo: "RP-BIENES", concepto: "Certificado de poseer o no poseer bienes", monto: 10, baseLegal: `${ORD_152}, art. 35 c) y d)` }],
    normativa: `${ORD_152}, arts. 35 c) y d) y 45` },
  { slug: "tarifas-agua-potable", modulo: "impuestos", depto: "DFIN", modalidad: "informativo",
    nombre: "Tarifas de agua potable",
    descripcion: "Consumo mínimo hasta 15 m³ al mes: USD 3,00 residencial y público, USD 4,25 comercial y USD 7,30 industrial. Cada m³ adicional se cobra según su rango (de USD 0,36 a 0,64). Calcula tu planilla en la calculadora de la normativa.",
    palabras: ["agua", "agua potable", "planilla", "consumo", "medidor", "m3", "alcantarillado", "tarifa"],
    requisitos: [],
    normativa: `${ORD_13}, art. 49` },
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
  { titulo: "Impuesto predial urbano 2026–2027",
    contenido: "Los predios urbanos pagan el 1,60 por mil del avalúo catastral, más USD 4 de servicios administrativos y la tasa de seguridad ciudadana (1 por 10.000 del avalúo). Ejemplo: un avalúo de USD 50.000 paga 80 + 4 + 5 = USD 89. Vence el 31 de diciembre. Quien paga en el primer semestre tiene descuento: 10 % del 1 al 15 de enero, bajando hasta 1 % del 16 al 30 de junio; desde julio se cobra el recargo de ley. Los solares no edificados pueden tener un recargo adicional.",
    fuente: `${ORD_31}, arts. 15, 18, 20, 27–29`, ruta: "/normativa/calculadora", etiquetas: ["predial", "impuesto", "urbano", "descuento", "recargo", "vencimiento", "avaluo"] },
  { titulo: "Impuesto predial rural 2026–2027",
    contenido: "En predios rurales la alícuota depende del avalúo: hasta USD 7.050 están exentos; hasta USD 300.000, 0,72 por mil; hasta USD 600.000, 0,77 por mil; más, 1,40 por mil. Se suman USD 4 de servicios administrativos, el 0,15 por mil para el Cuerpo de Bomberos, USD 2 de mantenimiento catastral en predios de hasta 15 RBU y la tasa de seguridad ciudadana. Se puede pagar en dos dividendos (1 de marzo y 1 de septiembre); desde el 1 de enero del año siguiente corre interés de mora y cobro coactivo.",
    fuente: `${ORD_30}, arts. 18–20, 33, 35 y 36`, ruta: "/normativa/calculadora", etiquetas: ["predial", "rural", "impuesto", "bomberos", "dividendos", "mora", "exento"] },
  { titulo: "Exenciones del impuesto predial",
    contenido: "Las personas de 65 años o más con ingresos de hasta 5 RBU o patrimonio de hasta 500 RBU están exoneradas; si exceden, pagan solo por la diferencia. Las personas con discapacidad (o quienes las tienen a su cuidado) tienen 50 % de exención en un inmueble de hasta 500 RBU. En predios rurales también están exentos los de avalúo hasta 15 RBU. Las solicitudes se presentan en la Dirección Financiera hasta el 30 de noviembre, con la documentación de respaldo.",
    fuente: `${ORD_31}, art. 23; ${ORD_30}, art. 20`, ruta: "/tramites/pago-impuesto-predial", etiquetas: ["exencion", "exoneracion", "adulto mayor", "tercera edad", "discapacidad", "rebaja"] },
  { titulo: "Tasa anual de seguridad ciudadana",
    contenido: "Desde el 1 de enero de 2026 todos los predios pagan una tasa de seguridad de 1 por 10.000 de su avalúo, incluida en la carta de pago predial y sin descuentos por pronto pago. Las actividades económicas pagan 1 por mil del patrimonio al obtener la patente; si funcionan en un predio propio, pagan solo la tasa mayor. Lo recaudado se destina a prevención de la violencia, equipamiento de vigilancia y convenios con la Policía.",
    fuente: `${ORD_20}, arts. 3, 6–12`, ruta: "/tramites/patente-municipal", etiquetas: ["seguridad", "tasa de seguridad", "patente", "predial", "policia"] },
  { titulo: "Aranceles del Registro de la Propiedad",
    contenido: "Inscribir una compraventa, adjudicación, donación o partición cuesta según la cuantía: USD 80 hasta USD 10.000; luego una fracción básica más un porcentaje del excedente (por ejemplo, USD 310 + 0,70 % entre USD 50.000 y 60.000). Hipotecas: USD 80 hasta USD 10.000 de avalúo y 0,50 % del excedente, con máximo de USD 5.000. Certificados de propiedad, gravámenes, historial de dominio o bienes: USD 10; certificado de búsqueda: USD 8; posesión efectiva: USD 60; propiedad horizontal: USD 100. No se suman tasas administrativas.",
    fuente: `${ORD_152}, arts. 33–35 y 46`, ruta: "/normativa/calculadora", etiquetas: ["registro", "arancel", "inscripcion", "escritura", "compraventa", "hipoteca", "certificado", "gravamenes"] },
  { titulo: "Catastrar después de comprar",
    contenido: "Quien adquiere un inmueble urbano debe catastrarlo en la Unidad de Avalúos y Catastro dentro de 30 días desde su inscripción en el Registro de la Propiedad, con copia de la escritura inscrita. Si pasaron más de tres meses desde la inscripción, se adjunta un certificado actualizado del Registro.",
    fuente: `${ORD_31}, art. 37`, ruta: "/tramites/actualizacion-predial", etiquetas: ["catastrar", "compraventa", "transferencia", "escritura", "30 dias"] },
  { titulo: "Tarifas de agua potable",
    contenido: "Hay cuatro categorías: residencial, comercial, industrial y pública (paga como residencial). El consumo de hasta 15 m³ tiene una tarifa mínima: USD 3,00 residencial, 4,25 comercial y 7,30 industrial. Cada m³ adicional se cobra según el rango: residencial 0,36 (16–25 m³), 0,48 (26–35), 0,53 (36–45) y 0,58 (más de 45); comercial 0,48 / 0,53 / 0,58 / 0,64; industrial 0,44 / 0,53 / 0,58 / 0,64.",
    fuente: `${ORD_13}, art. 49`, ruta: "/normativa/calculadora", etiquetas: ["agua", "agua potable", "planilla", "consumo", "tarifa", "m3"] },
  { titulo: "PDOT y PUGS de Pangua",
    contenido: "El cantón tiene 719,57 km²: la cabecera El Corazón y las parroquias rurales Moraspungo, Ramón Campaña y Pinllopata; más del 70 % del territorio es rural. El Plan de Desarrollo y Ordenamiento Territorial 2023–2027 y el Plan de Uso y Gestión del Suelo 2020–2032 se actualizaron en marzo de 2025. El PUGS define la clasificación del suelo, los polígonos de intervención y sus determinantes (lote mínimo, ocupación y altura), que se consultan en el IPRUS de cada predio.",
    fuente: `${ORD_14}; ${ORD_20}, exposición de motivos`, ruta: "/tramites/informe-regulacion-urbana", etiquetas: ["pdot", "pugs", "uso de suelo", "parroquias", "zonificacion", "poligono"] },
];

/** Impuesto predial 2026: en Pangua según las ordenanzas N.º 30, 31 y 20; en otros municipios, valor demostrativo. */
export function obligacionPredial2026(municipioId: string, avaluo: number, zona: "urbana" | "rural") {
  if (municipioId !== ID.pangua) {
    return { concepto: "Impuesto predial (valor demostrativo)", monto: (avaluo * 0.0012).toFixed(2), detalle: null, baseLegal: null };
  }
  const l = liquidarPredial(avaluo, zona);
  return {
    concepto: zona === "urbana" ? "Impuesto predial urbano" : "Impuesto predial rural",
    monto: l.total.toFixed(2),
    detalle: JSON.stringify(l.lineas),
    baseLegal: zona === "urbana" ? "Ordenanzas N.º 31 (predial urbano 2026–2027) y N.º 20 (seguridad ciudadana)" : "Ordenanzas N.º 30 (predial rural 2026–2027) y N.º 20 (seguridad ciudadana)",
  };
}
