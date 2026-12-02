import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { pdfCertificado, pdfComprobante, pdfReporte } from "@/server/documentos/pdf";
import { celdaCsv } from "@/server/documentos/respuesta";
import { proveedorFirma } from "@/server/adapters/firma";
import { normalizarFiltros } from "@/server/panel";

const CERT = {
  codigo_unico: "PGD-ABCDEF1234", tipo: "permiso_construccion", estado: "vigente", emitido_at: "2026-12-02T15:00:00Z", sha256: "a".repeat(64),
  datos: {
    numero: "PAN-2026-000004", tramite: "Permiso de construcción", decision: "aprobado", motivo: "Cumple 😀 la normativa → demo",
    solicitante: "María Demo Ficticia", cedula_parcial: "******0016", predio: "0501-01-002-0014", direccion_predio: "Av. Ejemplo",
    parroquia: "El Corazón", area_terreno_m2: 250, area_construccion_m2: 0, funcionario: "Pablo Planificación Demo", cargo: "Arquitecto revisor",
    departamento: "Planificación y Urbanismo", municipio: "Cantón Pangua",
    datos: { tipo_obra: "Vivienda unifamiliar", area_construir_m2: 120, pisos: 2, profesional: "Arq. Demo", descripcion: "Casa de dos plantas" },
  },
};

describe("PDF demostrativos", () => {
  it("genera un PDF válido de una página con metadatos de documento demostrativo", async () => {
    const bytes = await pdfCertificado(CERT, "http://localhost:3100/verificar/PGD-ABCDEF1234");
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getSubject()).toBe("DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL");
    expect(doc.getTitle()).toContain("Permiso de construcción");
  });

  it("tolera caracteres fuera de WinAnsi (emojis, flechas) y documentos históricos con datos mínimos", async () => {
    const minimo = { ...CERT, tipo: "resolucion_negativa", estado: "anulado", sha256: null, datos: { numero: "PAN-2025-000001", tramite: "X", decision: "rechazado", historico: true } };
    await expect(pdfCertificado(minimo, "http://x/verificar/PGD-H000000001")).resolves.toBeInstanceOf(Uint8Array);
  });

  it("genera comprobantes y reportes multipágina", async () => {
    const c = await pdfComprobante({ numero: "CMP-2026-000001", emitido_at: "2026-12-02T10:00:00Z", monto: "18.00", referencia: "ABC", detalle: "Impuesto predial 2026",
      clave_catastral: "0501", nombres: "María", apellidos: "Demo", municipio: "Cantón Pangua", estado: "aprobado" }, "http://x/verificar/CMP-2026-000001");
    expect((await PDFDocument.load(c)).getPageCount()).toBe(1);
    const filas = Array.from({ length: 80 }, (_, i) => [`Fila ${i}`, String(i)] as [string, string]);
    const r = await pdfReporte("Resumen", "periodo", [{ titulo: "Mucho", filas }]);
    expect((await PDFDocument.load(r)).getPageCount()).toBeGreaterThan(1);
  });

  it("el adaptador de firma no firma ni altera el documento en el prototipo", async () => {
    const f = proveedorFirma();
    expect(f.disponible).toBe(false);
    const bytes = new Uint8Array([1, 2, 3]);
    expect(await f.firmar(bytes, { usuarioId: "x", nombre: "y" })).toBe(bytes);
  });
});

describe("Exportación CSV segura", () => {
  it("neutraliza fórmulas y escapa separadores", () => {
    expect(celdaCsv("=HYPERLINK(\"http://malo\")")).toBe("\"'=HYPERLINK(\"\"http://malo\"\")\"");
    expect(celdaCsv("+1")).toBe("'+1");
    expect(celdaCsv("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(celdaCsv("a,b")).toBe("\"a,b\"");
    expect(celdaCsv(null)).toBe("");
    expect(celdaCsv({ a: 1 })).toBe("\"{\"\"a\"\":1}\"");
  });
});

describe("Filtros del dashboard", () => {
  it("valida fechas, ordena el rango, lo limita a 2 años y descarta ids inválidos", () => {
    const f = normalizarFiltros({ desde: "2026-12-01", hasta: "2026-01-01", departamento: "no-es-uuid" });
    expect(f.desde).toBe("2026-01-01");
    expect(f.hasta).toBe("2026-12-01");
    expect(f.departamento).toBeUndefined();
    const largo = normalizarFiltros({ desde: "2020-01-01", hasta: "2026-12-01" });
    expect((Date.parse(largo.hasta) - Date.parse(largo.desde)) / 86_400_000).toBeLessThanOrEqual(731);
    expect(normalizarFiltros({ desde: "'; drop table x;--" }).desde).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
