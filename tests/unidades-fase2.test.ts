import { describe, expect, it } from "vitest";
import { esquemaFormulario, separarPredio, type CampoForm } from "@/lib/tramites/formulario";
import { detectarTipo, nombreSeguro, validarArchivo, TAMANO_MAXIMO } from "@/lib/validation/archivo";
import { urlDocumento, verificarFirma, VIGENCIA_ENLACE_S } from "@/server/url-firmada";
import { clasificarRequisito } from "@/server/db/seed-data";

const CAMPOS: CampoForm[] = [
  { nombre: "predio", etiqueta: "Predio", tipo: "predio", obligatorio: true },
  { nombre: "tipo_obra", etiqueta: "Tipo", tipo: "seleccion", obligatorio: true, opciones: ["Vivienda", "Comercial"] },
  { nombre: "area", etiqueta: "Área", tipo: "numero", obligatorio: true },
  { nombre: "notas", etiqueta: "Notas", tipo: "texto_largo", obligatorio: false },
];
const PREDIO = "00000000-0000-4000-8000-000000000123";

describe("Motor de formularios dinámicos", () => {
  it("el borrador acepta campos vacíos pero valida formato", () => {
    expect(esquemaFormulario(CAMPOS, false).safeParse({ predio: "", tipo_obra: "", area: "" }).success).toBe(true);
    expect(esquemaFormulario(CAMPOS, false).safeParse({ area: "abc" }).success).toBe(false);
    expect(esquemaFormulario(CAMPOS, false).safeParse({ tipo_obra: "Inventado" }).success).toBe(false);
  });

  it("el envío exige los obligatorios e identifica cuáles faltan", () => {
    const r = esquemaFormulario(CAMPOS, true).safeParse({ predio: PREDIO, tipo_obra: "", area: "" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(r.error.issues.map((i) => i.path[0]).sort()).toEqual(["area", "tipo_obra"]);
      expect(r.error.issues.every((i) => i.message === "Campo obligatorio")).toBe(true);
    }
  });

  it("convierte números, descarta campos no definidos y separa el predio", () => {
    const r = esquemaFormulario(CAMPOS, true).safeParse({ predio: PREDIO, tipo_obra: "Vivienda", area: "120.5", intruso: "<script>" });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data).toEqual({ predio: PREDIO, tipo_obra: "Vivienda", area: 120.5, notas: undefined });
      expect(separarPredio(CAMPOS, r.data)).toEqual({ predioId: PREDIO, datos: { tipo_obra: "Vivienda", area: 120.5, notas: undefined } });
    }
  });

  it("rechaza números negativos", () => {
    expect(esquemaFormulario(CAMPOS, true).safeParse({ predio: PREDIO, tipo_obra: "Vivienda", area: "-5" }).success).toBe(false);
  });
});

describe("Validación de archivos por firma binaria", () => {
  const pdf = new TextEncoder().encode("%PDF-1.4\n%prueba");
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);

  it("reconoce PDF, PNG y JPG reales", () => {
    expect(detectarTipo(pdf)).toBe("application/pdf");
    expect(detectarTipo(png)).toBe("image/png");
    expect(detectarTipo(jpg)).toBe("image/jpeg");
  });

  it("rechaza ejecutables o HTML disfrazados, vacíos y demasiado grandes", () => {
    expect(validarArchivo(new TextEncoder().encode("MZ\x90\x00"), 4).ok).toBe(false);
    expect(validarArchivo(new TextEncoder().encode("<html><script>"), 14).ok).toBe(false);
    expect(validarArchivo(pdf, 0).ok).toBe(false);
    expect(validarArchivo(pdf, TAMANO_MAXIMO + 1).ok).toBe(false);
    expect(validarArchivo(pdf, pdf.length)).toEqual({ ok: true, mime: "application/pdf" });
  });

  it("el nombre visible no admite rutas y usa la extensión real", () => {
    expect(nombreSeguro("../../etc/passwd.exe", "application/pdf")).toBe("passwd.pdf");
    expect(nombreSeguro("C:\\temp\\Plano <final>.png", "image/png")).toBe("Plano _final_.png");
    expect(nombreSeguro("", "image/jpeg")).toBe("archivo.jpg");
  });
});

describe("Enlaces temporales firmados", () => {
  const doc = "11111111-1111-4111-8111-111111111111";
  const yo = "22222222-2222-4222-8222-222222222222";
  const otro = "33333333-3333-4333-8333-333333333333";
  const partes = (url: string) => { const u = new URL(url, "http://x"); return [u.searchParams.get("exp"), u.searchParams.get("firma")] as const; };

  it("valida el enlace del propio usuario dentro de la vigencia", () => {
    const ahora = Date.now();
    const [exp, firma] = partes(urlDocumento(doc, yo, ahora));
    expect(verificarFirma(doc, yo, exp, firma, ahora)).toBe(true);
  });

  it("no sirve para otro usuario, otro documento, ni después de expirar", () => {
    const ahora = Date.now();
    const [exp, firma] = partes(urlDocumento(doc, yo, ahora));
    expect(verificarFirma(doc, otro, exp, firma, ahora)).toBe(false);
    expect(verificarFirma(otro, yo, exp, firma, ahora)).toBe(false);
    expect(verificarFirma(doc, yo, exp, firma, ahora + (VIGENCIA_ENLACE_S + 1) * 1000)).toBe(false);
    expect(verificarFirma(doc, yo, String(Number(exp) + 3600), firma, ahora)).toBe(false);
  });
});

describe("Clasificación de requisitos", () => {
  it("distingue documentos, datos y opcionales", () => {
    expect(clasificarRequisito("Planos estructurales (PDF)")).toEqual({ esDocumento: true, obligatorio: true });
    expect(clasificarRequisito("Clave catastral del predio")).toEqual({ esDocumento: false, obligatorio: true });
    expect(clasificarRequisito("Planos o croquis de la construcción (si aplica)")).toEqual({ esDocumento: true, obligatorio: false });
  });
});
