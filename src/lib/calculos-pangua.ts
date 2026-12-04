/**
 * Cálculos de REFERENCIA con ordenanzas públicas del cantón Pangua (solo municipio piloto).
 * Funciones puras, sin acceso a datos: las usan la siembra, la calculadora pública y las pruebas.
 * Son una interpretación técnica no validada por el GAD; no constituyen una liquidación oficial.
 * Supuestos y puntos por confirmar: docs/normativa-pangua.md.
 *
 *  - Predial urbano: Ordenanza N.º 31, bienio 2026–2027 (arts. 18, 20 y 28).
 *  - Predial rural: Ordenanza N.º 30, bienio 2026–2027 (arts. 18–20 y 33).
 *  - Tasa anual de seguridad ciudadana: Ordenanza N.º 20 (arts. 6–8 y 11).
 *  - Aranceles del Registro de la Propiedad: Ordenanza N.º 152 (arts. 33–35).
 *  - Pliego tarifario de agua potable: Ordenanza N.º 13, reforma del art. 49.
 */

export type Linea = { concepto: string; base: string; valor: number };
export type Liquidacion = { lineas: Linea[]; total: number };
export type Zona = "urbana" | "rural";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const suma = (lineas: Linea[]) => r2(lineas.reduce((a, l) => a + l.valor, 0));
const usd = (n: number) => n.toLocaleString("es-EC", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function montoValido(n: number, nombre: string) {
  if (!Number.isFinite(n) || n < 0 || n > 1e10) throw new RangeError(`${nombre} fuera de rango`);
}

// ---------------------------------------------------------------- impuesto predial

/** Avalúo hasta el cual el predio rural no paga impuesto (15 RBU; tabla del art. 18 de la Ordenanza N.º 30). */
export const LIMITE_EXENTO_RURAL = 7050;

const TABLA_RURAL = [
  { hasta: LIMITE_EXENTO_RURAL, porMil: 0 },
  { hasta: 300_000, porMil: 0.72 },
  { hasta: 600_000, porMil: 0.77 },
  { hasta: Infinity, porMil: 1.4 },
] as const;

const ORD_20 = "Ord. N.º 20, arts. 6–8";

/**
 * Carta de pago predial anual de un predio de Pangua (sin descuentos, recargos ni exenciones personales).
 * Urbano: 1,60 por mil + USD 4 de servicios administrativos + tasa de seguridad (1 por 10.000).
 * Rural: alícuota por tramo de avalúo (0 / 0,72 / 0,77 / 1,40 por mil) + USD 4 + USD 2 de mantenimiento
 * catastral (hasta 15 RBU) + 0,15 por mil para el Cuerpo de Bomberos + tasa de seguridad.
 */
export function liquidarPredial(avaluo: number, zona: Zona): Liquidacion {
  montoValido(avaluo, "Avalúo");
  const seguridad: Linea = { concepto: "Tasa anual de seguridad ciudadana (1 por 10.000 del avalúo)", base: ORD_20, valor: r2(avaluo / 10_000) };
  let lineas: Linea[];
  if (zona === "urbana") {
    lineas = [
      { concepto: "Impuesto predial urbano (1,60 por mil del avalúo)", base: "Ord. N.º 31, arts. 18 y 20", valor: r2((avaluo * 1.6) / 1000) },
      { concepto: "Servicios administrativos", base: "Ord. N.º 31, art. 20", valor: 4 },
      seguridad,
    ];
  } else {
    const tramo = TABLA_RURAL.find((t) => avaluo <= t.hasta)!;
    lineas = [
      tramo.porMil === 0
        ? { concepto: `Impuesto predial rural: exento (avalúo hasta USD ${usd(LIMITE_EXENTO_RURAL)})`, base: "Ord. N.º 30, arts. 18 y 20 a)", valor: 0 }
        : { concepto: `Impuesto predial rural (${String(tramo.porMil).replace(".", ",")} por mil del avalúo)`, base: "Ord. N.º 30, art. 18", valor: r2((avaluo * tramo.porMil) / 1000) },
      ...(avaluo <= LIMITE_EXENTO_RURAL ? [{ concepto: "Mantenimiento catastral", base: "Ord. N.º 30, art. 19 a)", valor: 2 }] : []),
      { concepto: "Servicios administrativos", base: "Ord. N.º 30, art. 19 b)", valor: 4 },
      { concepto: "Contribución al Cuerpo de Bomberos (0,15 por mil)", base: "Ord. N.º 30, art. 19 c)", valor: r2((avaluo * 0.15) / 1000) },
      seguridad,
    ];
  }
  return { lineas, total: suma(lineas) };
}

/** Descuento por pronto pago del predial URBANO según la fecha (AAAA-MM-DD). Ord. N.º 31, art. 28. */
export function descuentoPredialUrbano(fechaISO: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaISO);
  if (!m) return 0;
  const mes = Number(m[2]);
  const primeraQuincena = Number(m[3]) <= 15;
  const tabla: Record<number, [number, number]> = { 1: [10, 9], 2: [8, 7], 3: [6, 5], 4: [4, 3], 5: [3, 2], 6: [2, 1] };
  const fila = tabla[mes];
  return fila ? fila[primeraQuincena ? 0 : 1] : 0;
}

// ---------------------------------------------------------------- Registro de la Propiedad

type Tramo = { desde: number; hasta: number; base: number; pct: number; tabla: 1 | 2; categoria: number };

const BASES_T1 = [80, 80, 130, 185, 245, 310, 380, 455, 535, 620, 710, 805, 905, 1010, 1120, 1235, 1355, 1480, 1610, 1745];
const T1: Tramo[] = BASES_T1.map((base, i) => ({
  desde: i * 10_000, hasta: (i + 1) * 10_000, base, pct: i === 0 ? 0 : r2(0.5 + 0.05 * (i - 1)), tabla: 1, categoria: i + 1,
}));
// [límite inferior, límite superior, tasa fracción básica, % fracción excedente]
const T2_DATOS: [number, number, number, number][] = [
  [200_000, 500_000, 1885, 0.1], [500_000, 800_000, 2185, 0.15], [800_000, 1_100_000, 2335, 0.2], [1_100_000, 1_400_000, 2785, 0.25],
  [1_400_000, 1_700_000, 3085, 0.3], [1_700_000, 2_000_000, 3685, 0.35], [2_000_000, 2_300_000, 4135, 0.4], [2_300_000, 2_600_000, 4885, 0.45],
  [2_600_000, 2_900_000, 5485, 0.5], [2_900_000, 3_200_000, 6385, 0.55], // la tabla publicada dice "hasta 3.000.000" y la categoría 11 empieza en 3.200.000,01
  [3_200_000, 3_500_000, 7135, 0.6], [3_500_000, 3_800_000, 8185, 0.65], [3_800_000, 4_100_000, 9085, 0.7], [4_100_000, 4_400_000, 10285, 0.75],
  [4_400_000, 4_700_000, 11335, 0.8], [4_700_000, 5_000_000, 12685, 0.85], [5_000_000, 5_300_000, 13885, 0.9], [5_300_000, 5_600_000, 15385, 0.95],
  [5_600_000, 5_900_000, 16735, 1], [5_900_000, Infinity, 18385, 2.75],
];
const T2: Tramo[] = T2_DATOS.map(([desde, hasta, base, pct], i) => ({ desde, hasta, base, pct, tabla: 2, categoria: i + 1 }));
const TRAMOS_REGISTRO = [...T1, ...T2];

export type Arancel = { valor: number; tabla: 1 | 2; categoria: number; formula: string; nota?: string };

/**
 * Arancel por inscripción de actos con cuantía (compraventas, adjudicaciones, donaciones, particiones…).
 * arancel = tasa de la fracción básica + % de la fracción excedente × (cuantía − límite inferior). Ord. N.º 152, arts. 33 y 34 d).
 */
export function arancelInscripcion(cuantia: number): Arancel {
  montoValido(cuantia, "Cuantía");
  const t = TRAMOS_REGISTRO.find((x) => cuantia <= x.hasta)!;
  const excedente = Math.max(0, cuantia - t.desde);
  const valor = r2(t.base + (excedente * t.pct) / 100);
  const formula = t.pct === 0 ? `USD ${usd(t.base)} (fracción básica)` : `USD ${usd(t.base)} + ${String(t.pct).replace(".", ",")} % × USD ${usd(excedente)}`;
  const nota = t.tabla === 2 && t.categoria === 10 && cuantia > 3_000_000
    ? "La tabla publicada no cubre cuantías entre USD 3.000.000,01 y 3.200.000; se aplicó la categoría 10."
    : undefined;
  return { valor, tabla: t.tabla, categoria: t.categoria, formula, nota };
}

/** Arancel por registro de hipotecas: USD 80 hasta USD 10.000 de avalúo y 0,50 % del excedente; máximo USD 5.000. Ord. N.º 152, art. 34 h). */
export function arancelHipoteca(avaluo: number): number {
  montoValido(avaluo, "Avalúo");
  return r2(Math.min(5000, 80 + Math.max(0, avaluo - 10_000) * 0.005));
}

/** Valores fijos del Registro de la Propiedad (Ord. N.º 152, arts. 34, 35, 37, 41 y 43). */
export const ARANCELES_FIJOS: { concepto: string; valor: number; base: string }[] = [
  { concepto: "Certificado de propiedad, gravámenes, historial de dominio o de no poseer bienes", valor: 10, base: "art. 35 c)" },
  { concepto: "Certificado de poseer bienes", valor: 10, base: "art. 35 d)" },
  { concepto: "Certificado de búsqueda", valor: 8, base: "art. 35 j)" },
  { concepto: "Razones y marginaciones", valor: 8, base: "art. 35 b)" },
  { concepto: "Copias certificadas", valor: 10, base: "art. 35 k)" },
  { concepto: "Certificación de matrícula inmobiliaria", valor: 30, base: "art. 35 h)" },
  { concepto: "Inscripción de posesión efectiva", valor: 60, base: "art. 35 a)" },
  { concepto: "Rectificaciones o aclaratorias con nueva acta registral", valor: 50, base: "art. 35 e)" },
  { concepto: "Cancelación de hipoteca o arrendamiento", valor: 50, base: "art. 35 g)" },
  { concepto: "Embargos, prohibiciones, demandas y sus cancelaciones", valor: 10, base: "art. 34 g)" },
  { concepto: "Patrimonio familiar o reserva de usufructo", valor: 50, base: "art. 34 b)" },
  { concepto: "Testamentos (inscripción o revocatoria)", valor: 80, base: "art. 34 c)" },
  { concepto: "Declaratoria de propiedad horizontal", valor: 100, base: "art. 34 a)" },
  { concepto: "Protocolización de fraccionamientos, particiones, excedentes y diferencias", valor: 50, base: "art. 37" },
  { concepto: "Unificación de lotes", valor: 60, base: "art. 41" },
  { concepto: "Actualización de superficie", valor: 60, base: "art. 43" },
];

// ---------------------------------------------------------------- agua potable

export type CategoriaAgua = "residencial" | "comercial" | "industrial";

const PLIEGO_AGUA: Record<CategoriaAgua, { minimo: number; tarifas: [number, number, number, number] }> = {
  residencial: { minimo: 3, tarifas: [0.36, 0.48, 0.53, 0.58] },
  comercial: { minimo: 4.25, tarifas: [0.48, 0.53, 0.58, 0.64] },
  industrial: { minimo: 7.3, tarifas: [0.44, 0.53, 0.58, 0.64] },
};
const RANGOS_AGUA = [
  { desde: 15, hasta: 25, etiqueta: "16 a 25 m³" },
  { desde: 25, hasta: 35, etiqueta: "26 a 35 m³" },
  { desde: 35, hasta: 45, etiqueta: "36 a 45 m³" },
  { desde: 45, hasta: Infinity, etiqueta: "más de 45 m³" },
] as const;

/**
 * Consumo mensual de agua potable: tarifa mínima hasta 15 m³ y cada m³ adicional al precio de su rango
 * (cálculo escalonado). La categoría pública paga la tarifa residencial. No incluye alcantarillado.
 * Ord. N.º 13 (reforma del art. 49).
 */
export function planillaAgua(m3: number, categoria: CategoriaAgua): Liquidacion {
  if (!Number.isFinite(m3) || m3 < 0 || m3 > 100_000) throw new RangeError("Consumo fuera de rango");
  const p = PLIEGO_AGUA[categoria];
  const lineas: Linea[] = [{ concepto: "Tarifa mínima (0 a 15 m³)", base: "Ord. N.º 13, art. 49", valor: p.minimo }];
  RANGOS_AGUA.forEach((r, i) => {
    const m = Math.max(0, Math.min(m3, r.hasta) - r.desde);
    if (m > 0) lineas.push({ concepto: `${String(m).replace(".", ",")} m³ en el rango de ${r.etiqueta} × USD ${usd(p.tarifas[i])}`, base: "Ord. N.º 13, art. 49", valor: r2(m * p.tarifas[i]) });
  });
  return { lineas, total: suma(lineas) };
}
