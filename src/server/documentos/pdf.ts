/**
 * Generación de PDF demostrativos (pdf-lib, sin dependencias nativas).
 * Todos los documentos llevan: identificador único, fecha de emisión, QR de verificación,
 * estado, datos del expediente y la leyenda DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL.
 * NO se simula ninguna firma: se indica expresamente que el documento no está firmado.
 */
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";
import { formatoFecha, formatoUSD } from "@/lib/format";

const VERDE = rgb(0.086, 0.396, 0.204);
const NOCHE = rgb(0.059, 0.09, 0.165);
const GRIS = rgb(0.278, 0.333, 0.412);
const ROJO = rgb(0.75, 0.1, 0.1);
const LEYENDA = "DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL";

export const TITULOS: Record<string, string> = {
  certificado_catastral: "Certificado catastral",
  certificado_gravamenes: "Certificado de gravámenes",
  permiso_construccion: "Permiso de construcción",
  resolucion_aprobatoria: "Resolución aprobatoria",
  resolucion_negativa: "Resolución de negativa",
};

/** Las fuentes estándar usan WinAnsi: se reemplaza lo que no pueda codificarse. */
const limpiar = (t: unknown) =>
  String(t ?? "—").normalize("NFC").replace(/[^\x20-\x7E -ÿ–—‘’“”•…€]/g, "?");

class Lienzo {
  y: number;
  constructor(public page: PDFPage, public f: PDFFont, public b: PDFFont, inicio: number) { this.y = inicio; }

  texto(t: unknown, x: number, tam = 10, opt: { negrita?: boolean; color?: ReturnType<typeof rgb>; ancho?: number } = {}) {
    const fuente = opt.negrita ? this.b : this.f;
    const lineas = this.partir(limpiar(t), fuente, tam, opt.ancho ?? 595 - 50 - x);
    for (const l of lineas) {
      this.page.drawText(l, { x, y: this.y, size: tam, font: fuente, color: opt.color ?? NOCHE });
      this.y -= tam * 1.4;
    }
  }

  campo(etiqueta: string, valor: unknown, x = 50, ancho = 495) {
    this.page.drawText(limpiar(etiqueta).toUpperCase(), { x, y: this.y, size: 7, font: this.b, color: GRIS });
    this.y -= 11;
    this.texto(valor, x, 10.5, { ancho });
    this.y -= 4;
  }

  partir(t: string, fuente: PDFFont, tam: number, ancho: number): string[] {
    const palabras = t.split(/\s+/);
    const lineas: string[] = [];
    let actual = "";
    for (const p of palabras) {
      const prueba = actual ? `${actual} ${p}` : p;
      if (fuente.widthOfTextAtSize(prueba, tam) > ancho && actual) { lineas.push(actual); actual = p; } else actual = prueba;
    }
    if (actual) lineas.push(actual);
    return lineas.length ? lineas : [""];
  }
}

function dibujarQR(page: PDFPage, texto: string, x: number, y: number, tam: number) {
  const qr = QRCode.create(texto, { errorCorrectionLevel: "M" });
  const n = qr.modules.size;
  const modulo = tam / (n + 8); // zona silenciosa de 4 módulos
  page.drawRectangle({ x, y, width: tam, height: tam, color: rgb(1, 1, 1) });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c)) {
        page.drawRectangle({ x: x + (c + 4) * modulo, y: y + tam - (r + 5) * modulo, width: modulo, height: modulo, color: NOCHE });
      }
    }
  }
}

async function base(titulo: string, subtitulo: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${titulo} — documento demostrativo`);
  pdf.setAuthor("Pangua Digital (prototipo de HabitatCapital)");
  pdf.setSubject(LEYENDA);
  pdf.setProducer("Pangua Digital — prototipo");
  const page = pdf.addPage([595.28, 841.89]);
  const f = await pdf.embedFont(StandardFonts.Helvetica);
  const b = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Marca de agua diagonal
  page.drawText("DEMOSTRATIVO · SIN VALIDEZ LEGAL", { x: 70, y: 230, size: 40, font: b, color: rgb(0.85, 0.15, 0.15), opacity: 0.09, rotate: degrees(40) });
  // Encabezado (marca de la plataforma, sin escudos oficiales)
  page.drawRectangle({ x: 0, y: 771.89, width: 595.28, height: 70, color: VERDE });
  page.drawText("Pangua Digital", { x: 50, y: 808, size: 18, font: b, color: rgb(1, 1, 1) });
  page.drawText(limpiar(subtitulo), { x: 50, y: 790, size: 9, font: f, color: rgb(0.86, 0.99, 0.9) });
  page.drawText("PROTOTIPO", { x: 470, y: 805, size: 11, font: b, color: rgb(1, 1, 1) });
  // Franja de advertencia
  page.drawRectangle({ x: 50, y: 735, width: 495.28, height: 24, color: rgb(1, 0.93, 0.93), borderColor: ROJO, borderWidth: 1 });
  const w = b.widthOfTextAtSize(LEYENDA, 11);
  page.drawText(LEYENDA, { x: (595.28 - w) / 2, y: 743, size: 11, font: b, color: ROJO });

  const l = new Lienzo(page, f, b, 700);
  l.texto(titulo.toUpperCase(), 50, 18, { negrita: true });
  l.y -= 6;
  return { pdf, page, l, f, b };
}

function pie(page: PDFPage, f: PDFFont, texto: string) {
  page.drawLine({ start: { x: 50, y: 60 }, end: { x: 545, y: 60 }, thickness: 0.5, color: GRIS });
  const l = new Lienzo(page, f, f, 48);
  l.texto(texto, 50, 7.5, { color: GRIS, ancho: 495 });
}

export type DatosCertificado = {
  codigo_unico: string; tipo: string; estado: string; emitido_at: string; sha256: string | null;
  datos: Record<string, unknown> & { datos?: Record<string, unknown> };
};

export async function pdfCertificado(c: DatosCertificado, urlVerificacion: string): Promise<Uint8Array> {
  const d = c.datos;
  const titulo = TITULOS[c.tipo] ?? "Documento municipal";
  const { pdf, page, l, f, b } = await base(titulo, `${limpiar(d.municipio ?? "Municipio")} · Documento emitido por la plataforma`);

  l.campo("Código único", c.codigo_unico, 50, 250);
  const yGuardado = l.y;
  l.y += 25;
  l.campo("Fecha de emisión", formatoFecha(c.emitido_at, true), 300, 245);
  l.y = yGuardado;
  l.campo("Expediente", `${d.numero ?? "—"} · ${d.tramite ?? ""}`);
  if (d.solicitante) l.campo("Solicitante", `${d.solicitante}${d.cedula_parcial ? ` · C.I. ${d.cedula_parcial}` : ""}`);
  if (d.predio) {
    l.campo("Predio", `${d.predio} · ${d.direccion_predio ?? ""} · Parroquia ${d.parroquia ?? "—"}`);
    if (d.area_terreno_m2 != null) l.campo("Superficies", `Terreno ${d.area_terreno_m2} m² · Construcción ${d.area_construccion_m2 ?? 0} m²`);
  }
  if (c.tipo === "certificado_catastral" && d.avaluo != null) l.campo("Avalúo vigente (demostrativo)", formatoUSD(Number(d.avaluo)));
  if (c.tipo === "certificado_gravamenes") l.campo("Gravámenes", d.gravamenes ?? "No registra gravámenes (dato demostrativo)");
  if (c.tipo === "permiso_construccion" && d.datos) {
    const x = d.datos;
    l.campo("Obra autorizada", `${x.tipo_obra ?? "—"} · ${x.area_construir_m2 ?? "—"} m² · ${x.pisos ?? "—"} piso(s)`);
    l.campo("Profesional responsable", x.profesional);
    if (x.descripcion) l.campo("Descripción", x.descripcion);
  }
  l.campo("Decisión", d.decision === "rechazado" ? "NEGADO" : "APROBADO");
  if (d.motivo) l.campo("Motivación", d.motivo);
  if (d.funcionario) l.campo("Emitido por", `${d.funcionario} · ${d.cargo ?? ""} · ${d.departamento ?? ""}`);
  l.campo("Firma", "Documento NO firmado electrónicamente. La firma por un proveedor acreditado se integrará en una fase posterior.");
  if (c.estado === "anulado") {
    page.drawText("ANULADO", { x: 330, y: 420, size: 64, font: b, color: ROJO, opacity: 0.35, rotate: degrees(20) });
    l.campo("Estado", `ANULADO — ${d.anulado_motivo ?? ""}`);
  }

  // Bloque de verificación con QR
  const yQR = 80;
  page.drawRectangle({ x: 50, y: yQR, width: 495.28, height: 120, borderColor: VERDE, borderWidth: 1, color: rgb(0.94, 0.99, 0.96) });
  dibujarQR(page, urlVerificacion, 60, yQR + 10, 100);
  const v = new Lienzo(page, f, b, yQR + 95);
  v.texto("Verificación", 175, 11, { negrita: true });
  v.texto(`Escanee el código o visite: ${urlVerificacion}`, 175, 8.5, { ancho: 360 });
  v.texto(`Estado al emitir este archivo: ${c.estado.toUpperCase()}`, 175, 8.5, { ancho: 360 });
  if (c.sha256) v.texto(`Huella SHA-256 de los datos: ${c.sha256.slice(0, 32)}…`, 175, 7.5, { ancho: 360, color: GRIS });

  pie(page, f, `${LEYENDA}. Generado por un prototipo de HabitatCapital que no es un servicio oficial ni está autorizado por el GAD municipal. Datos ficticios.`);
  return pdf.save();
}

export type DatosComprobante = { numero: string; emitido_at: string; monto: string; referencia: string; detalle: string; clave_catastral: string | null; nombres: string; apellidos: string; municipio: string; estado: string };

export async function pdfComprobante(c: DatosComprobante, urlVerificacion: string): Promise<Uint8Array> {
  const { pdf, page, l, f } = await base("Comprobante de pago", `${c.municipio} · Pago simulado`);
  l.campo("Comprobante", c.numero);
  l.campo("Fecha de emisión", formatoFecha(c.emitido_at, true));
  l.campo("Contribuyente", `${c.nombres} ${c.apellidos}`);
  l.campo("Concepto", c.detalle);
  if (c.clave_catastral) l.campo("Clave catastral", c.clave_catastral);
  l.campo("Referencia", c.referencia);
  l.campo("Medio", "Simulador de pagos — no se movió dinero real");
  l.campo("Estado", c.estado);
  l.y -= 6;
  l.texto(`TOTAL: ${formatoUSD(c.monto)}`, 50, 20, { negrita: true });
  dibujarQR(page, urlVerificacion, 445, 90, 100);
  pie(page, f, `${LEYENDA}. No constituye comprobante tributario ni prueba de pago ante ninguna entidad.`);
  return pdf.save();
}

export type FilaReporte = [string, string];

export async function pdfReporte(titulo: string, periodo: string, secciones: { titulo: string; filas: FilaReporte[] }[]): Promise<Uint8Array> {
  const { pdf, l, f, b } = await base(titulo, `Reporte administrativo · ${periodo}`);
  let page = l.page;
  for (const s of secciones) {
    if (l.y < 140) {
      page = pdf.addPage([595.28, 841.89]);
      l.page = page;
      l.y = 790;
    }
    l.y -= 6;
    l.texto(s.titulo, 50, 12, { negrita: true, color: VERDE });
    for (const [k, v] of s.filas) {
      page.drawText(limpiar(k), { x: 60, y: l.y, size: 9.5, font: f, color: NOCHE });
      const tv = limpiar(v);
      page.drawText(tv, { x: 545 - b.widthOfTextAtSize(tv, 9.5), y: l.y, size: 9.5, font: b, color: NOCHE });
      l.y -= 14;
      if (l.y < 80) { page = pdf.addPage([595.28, 841.89]); l.page = page; l.y = 790; }
    }
  }
  pie(pdf.getPage(0), f, `${LEYENDA}. Datos ficticios generados para la demostración.`);
  return pdf.save();
}

/** Adjunto ficticio que acompaña a los expedientes de ejemplo (no es un documento real del ciudadano). */
export async function pdfAdjuntoFicticio(requisito: string, expediente: string,
  nota = "Archivo de relleno creado al sembrar los datos de demostración, para que el expediente se vea completo."): Promise<Uint8Array> {
  const { pdf, l, f } = await base("Adjunto ficticio", `Expediente de ejemplo ${expediente}`);
  l.campo("Requisito", requisito);
  l.campo("Expediente", expediente);
  l.y -= 6;
  l.texto(`${nota} No contiene información de ninguna persona ni de ningún predio real.`, 50, 10.5, { color: GRIS });
  pie(l.page, f, `${LEYENDA}. Datos ficticios generados para la demostración.`);
  return pdf.save();
}
