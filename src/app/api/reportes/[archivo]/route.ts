import { NextResponse } from "next/server";
import { sesionActual } from "@/server/auth/current";
import { withSession } from "@/server/db/session";
import { indicadores, normalizarFiltros } from "@/server/panel";
import { pdfReporte } from "@/server/documentos/pdf";
import { respuestaCsv, respuestaPdf } from "@/server/documentos/respuesta";
import { tienePermiso } from "@/lib/auth/permissions";
import { formatoFecha, formatoUSD } from "@/lib/format";

/** Exportaciones: resumen.pdf, expedientes.csv (reportes.exportar) y auditoria.csv (auditoria.ver). */
export async function GET(req: Request, { params }: { params: Promise<{ archivo: string }> }) {
  const { archivo } = await params;
  const s = await sesionActual();
  if (!s || s.tipo !== "funcionario") return new NextResponse("No autorizado", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const claims = { sub: s.sub, email: s.email, municipio_id: s.municipio_id };
  const auditar = (accion: string, detalle: object) => withSession(claims, (tx) => tx.query("select app.auditar($1, 'reporte', $2, $3)", [accion, archivo, detalle]));

  if (archivo === "resumen.pdf" || archivo === "expedientes.csv") {
    if (!tienePermiso(s.roles, "reportes.exportar")) return new NextResponse("Sin permiso", { status: 403 });
    const f = normalizarFiltros(sp);
    await auditar("reporte.exportar", f);

    if (archivo === "resumen.pdf") {
      const { i } = await indicadores(s, f);
      const k = i.kpis;
      const n = (v: unknown) => (v == null ? "—" : Number(v).toLocaleString("es-EC"));
      const pdf = await pdfReporte("Resumen ejecutivo", `${formatoFecha(f.desde)} – ${formatoFecha(f.hasta)}`, [
        { titulo: "Recaudación", filas: [["Periodo", formatoUSD(Number(k.recaudacion_periodo))], ["Hoy", formatoUSD(Number(k.recaudacion_hoy))], ["Mes en curso", formatoUSD(Number(k.recaudacion_mes))], ["Año en curso", formatoUSD(Number(k.recaudacion_anio))], ["Pagos por conciliar", n(k.por_conciliar)]] },
        { titulo: "Gestión de trámites", filas: [["Recibidos", n(k.recibidos)], ["Aprobados", n(k.aprobados)], ["Negados", n(k.rechazados)], ["Pendientes (actual)", n(k.pendientes)], ["Con plazo vencido", n(k.vencidos)], ["Tiempo promedio (días)", n(k.tiempo_promedio_dias)], ["Cumplimiento de plazos (%)", n(k.cumplimiento_plazos_pct)], ["Satisfacción (1-5)", n(k.satisfaccion_promedio)]] },
        { titulo: "Territorio e inversión", filas: [["Predios registrados", n(k.predios)], ["Permisos de construcción", n(k.permisos_construccion)], ["Proyectos de inversión recibidos", n(k.proyectos_inversion)], ["Inversión estimada declarada", formatoUSD(Number(k.inversion_estimada))]] },
        { titulo: "Por departamento (recibidos / pendientes)", filas: i.por_departamento.map((d) => [d.departamento, `${n(d.recibidos)} / ${n(d.pendientes)}`]) },
        { titulo: "Por parroquia", filas: i.por_parroquia.map((p) => [p.parroquia, n(p.recibidos)]) },
        { titulo: "Por tipo de servicio", filas: i.por_servicio.map((p) => [p.servicio, n(p.recibidos)]) },
      ]);
      return respuestaPdf(pdf, `resumen-ejecutivo-${f.desde}_${f.hasta}.pdf`);
    }

    // CSV de expedientes visibles por RLS (sin cédulas ni datos de contacto)
    const filas = await withSession(claims, async (tx) => (await tx.query<Record<string, unknown>>(
      `select e.numero, t.nombre tramite, s.nombre servicio, d.nombre departamento, es.nombre estado,
              (e.fecha_envio at time zone 'America/Guayaquil')::date::text envio, e.fecha_limite::text limite,
              (e.fecha_resolucion at time zone 'America/Guayaquil')::date::text resolucion, e.monto_total::text monto, pa.nombre parroquia
         from expedientes e join tipos_tramite t on t.id = e.tipo_tramite_id join catalogo_servicios s on s.id = t.servicio_id
         join estados_tramite es on es.codigo = e.estado left join departamentos d on d.id = e.departamento_id
         left join predios p on p.id = e.predio_id left join parroquias pa on pa.id = p.parroquia_id
        where e.numero is not null and (e.fecha_envio at time zone 'America/Guayaquil')::date between $1::date and $2::date
          and ($3::uuid is null or e.departamento_id = $3) and ($4::uuid is null or t.servicio_id = $4)
        order by e.fecha_envio`, [f.desde, f.hasta, f.departamento ?? null, f.servicio ?? null])).rows);
    return respuestaCsv(["Expediente", "Trámite", "Servicio", "Departamento", "Estado", "Envío", "Fecha límite", "Resolución", "Valor USD", "Parroquia"],
      filas.map((r) => Object.values(r)), `expedientes-${f.desde}_${f.hasta}.csv`);
  }

  if (archivo === "auditoria.csv") {
    if (!tienePermiso(s.roles, "auditoria.ver")) return new NextResponse("Sin permiso", { status: 403 });
    await auditar("reporte.exportar", { tipo: "auditoria" });
    const filas = await withSession(claims, async (tx) => (await tx.query<Record<string, unknown>>(
      `select a.id, a.created_at, u.email, a.accion, a.entidad, a.entidad_id, a.detalle
         from auditoria a left join usuarios u on u.id = a.usuario_id order by a.id desc limit 5000`)).rows);
    return respuestaCsv(["ID", "Fecha (UTC)", "Usuario", "Acción", "Entidad", "ID entidad", "Detalle"], filas.map((r) => Object.values(r)), "auditoria.csv");
  }

  return new NextResponse("No encontrado", { status: 404 });
}
