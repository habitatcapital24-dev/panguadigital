/**
 * Cálculos con las ordenanzas públicas de Pangua: predial urbano y rural (N.º 31, 30), tasa de seguridad
 * ciudadana (N.º 20), aranceles del Registro de la Propiedad (N.º 152) y agua potable (N.º 13).
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { arancelHipoteca, arancelInscripcion, descuentoPredialUrbano, liquidarPredial, planillaAgua } from "@/lib/calculos-pangua";
import { crearDbEnMemoria } from "@/server/db/client";
import { ID } from "@/server/db/seed-data";

describe("Impuesto predial 2026", () => {
  it("urbano: 1,60 por mil + USD 4 + tasa de seguridad de 1 por 10.000", () => {
    const l = liquidarPredial(50_000, "urbana");
    expect(l.lineas.map((x) => x.valor)).toEqual([80, 4, 5]);
    expect(l.total).toBe(89);
    expect(liquidarPredial(15_000, "urbana").total).toBe(29.5);
  });

  it("rural: alícuota por tramo, bomberos 0,15 por mil y mantenimiento catastral hasta 15 RBU", () => {
    // 31.000 × 0,72‰ = 22,32 + 4 + 4,65 (bomberos) + 3,10 (seguridad)
    expect(liquidarPredial(31_000, "rural").total).toBe(34.07);
    // exento de impuesto; paga 2 (mantenimiento) + 4 + 1,05 + 0,70
    const exento = liquidarPredial(7_000, "rural");
    expect(exento.lineas[0].valor).toBe(0);
    expect(exento.total).toBe(7.75);
    // 700.000 × 1,40‰ = 980 + 4 + 105 + 70
    expect(liquidarPredial(700_000, "rural").total).toBe(1159);
  });

  it("rechaza avalúos negativos o no numéricos", () => {
    expect(() => liquidarPredial(-1, "urbana")).toThrow(RangeError);
    expect(() => liquidarPredial(Number.NaN, "rural")).toThrow(RangeError);
  });

  it("descuento urbano por pronto pago del 10 % al 1 % entre enero y junio", () => {
    expect(descuentoPredialUrbano("2026-01-10")).toBe(10);
    expect(descuentoPredialUrbano("2026-01-16")).toBe(9);
    expect(descuentoPredialUrbano("2026-05-20")).toBe(2);
    expect(descuentoPredialUrbano("2026-06-30")).toBe(1);
    expect(descuentoPredialUrbano("2026-07-01")).toBe(0);
    expect(descuentoPredialUrbano("no-es-fecha")).toBe(0);
  });
});

describe("Aranceles del Registro de la Propiedad", () => {
  it("tabla 1: fracción básica más el porcentaje del excedente", () => {
    expect(arancelInscripcion(10_000).valor).toBe(80);
    expect(arancelInscripcion(15_000).valor).toBe(105);
    expect(arancelInscripcion(25_000).valor).toBe(157.5);
    expect(arancelInscripcion(55_000).valor).toBe(345);
    expect(arancelInscripcion(200_000)).toMatchObject({ valor: 1885, tabla: 1, categoria: 20 });
  });

  it("tabla 2 y el vacío de la tabla publicada entre 3.000.000 y 3.200.000", () => {
    expect(arancelInscripcion(250_000)).toMatchObject({ valor: 1935, tabla: 2, categoria: 1 });
    const vacio = arancelInscripcion(3_100_000);
    expect(vacio.valor).toBe(7485);
    expect(vacio.nota).toMatch(/no cubre/);
    expect(arancelInscripcion(6_000_000).valor).toBe(21135);
  });

  it("hipotecas: USD 80 + 0,50 % del excedente, con máximo de USD 5.000", () => {
    expect(arancelHipoteca(10_000)).toBe(80);
    expect(arancelHipoteca(50_000)).toBe(280);
    expect(arancelHipoteca(2_000_000)).toBe(5000);
  });
});

describe("Agua potable", () => {
  it("tarifa mínima hasta 15 m³ y excedente escalonado por rangos", () => {
    expect(planillaAgua(10, "residencial").total).toBe(3);
    expect(planillaAgua(20, "residencial").total).toBe(4.8);
    expect(planillaAgua(50, "residencial").total).toBe(19.6);
    expect(planillaAgua(15, "industrial").total).toBe(7.3);
    expect(planillaAgua(20, "comercial").total).toBe(6.65);
  });
});

describe("Siembra: obligaciones y tasas de Pangua", () => {
  let db: PGlite;
  beforeAll(async () => { db = await crearDbEnMemoria(); });

  const obligacion = (clave: string, anio: number) => db.query<{ concepto: string; monto: string; detalle: unknown[] | null }>(
    `select o.concepto, o.monto::text, o.detalle from obligaciones_tributarias o join predios p on p.id = o.predio_id
      where p.clave_catastral = $1 and o.anio = $2`, [clave, anio]).then((r) => r.rows[0]);

  it("el predial 2026 de Pangua sigue las ordenanzas, con desglose; 2025 y Valle Verde siguen siendo demostrativos", async () => {
    const urbano = await obligacion("0501-01-001-0001", 2026); // avalúo 50.000
    expect(urbano).toMatchObject({ concepto: "Impuesto predial urbano", monto: "89.00" });
    expect(urbano.detalle).toHaveLength(3);
    expect(await obligacion("0502-02-010-0003", 2026)).toMatchObject({ concepto: "Impuesto predial rural", monto: "34.07" });
    expect((await obligacion("0501-01-001-0001", 2025)).detalle).toBeNull();
    expect(await obligacion("1701-01-001-0001", 2026)).toMatchObject({ concepto: "Impuesto predial (valor demostrativo)", monto: "36.00", detalle: null });
  });

  it("la patente suma la tasa de seguridad de 1 por mil del patrimonio (solo en Pangua)", async () => {
    const calcular = (muni: string, datos: Record<string, unknown>) => db.query<{ m: string }>(
      `select app.calcular_monto_tramite(t.id, $2, null)::text m from tipos_tramite t where t.municipio_id = $1 and t.slug = 'patente-municipal'`,
      [muni, datos]).then((r) => r.rows[0].m);
    expect(await calcular(ID.pangua, { patrimonio: 15000 })).toBe("35.00");
    expect(await calcular(ID.pangua, {})).toBe("20.00");
    expect(await calcular(ID.valleVerde, { patrimonio: 15000 })).toBe("20.00");
  });

  it("los certificados del Registro citan la Ordenanza N.º 152", async () => {
    const r = await db.query<{ base_legal: string; monto: string }>(
      `select x.base_legal, x.monto::text from tasas x join tipos_tramite t on t.id = x.tipo_tramite_id
        where t.municipio_id = $1 and t.slug = 'certificado-gravamenes'`, [ID.pangua]);
    expect(r.rows).toEqual([{ base_legal: expect.stringContaining("N.º 152"), monto: "10.00" }]);
  });
});
