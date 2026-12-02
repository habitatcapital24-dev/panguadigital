"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Indicadores } from "@/server/panel";

/** Paleta validada (scripts/validate_palette.js): verde institucional + azul, ΔE CVD 27. */
const SERIE_1 = "#15803d";
const SERIE_2 = "#2563eb";
const TINTA = "#475569";
const REJILLA = "#e2e8f0";

const usd = (n: number) => new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const mes = (m: string) => `${MESES[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const dia = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
const eje = { stroke: TINTA, fontSize: 12, tickLine: false, axisLine: { stroke: REJILLA } } as const;
const tooltipEstilo = { contentStyle: { borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }, labelStyle: { color: "#0f172a", fontWeight: 600 } };

function Panel({ titulo, descripcion, children, tabla }: { titulo: string; descripcion?: string; children: React.ReactNode; tabla: { cabecera: string[]; filas: (string | number)[][] } }) {
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta">
      <h2 className="text-base font-semibold">{titulo}</h2>
      {descripcion && <p className="text-xs text-noche-600">{descripcion}</p>}
      <div className="mt-4">{children}</div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-xs font-semibold text-institucional">Ver datos en tabla</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead><tr>{tabla.cabecera.map((c) => <th key={c} scope="col" className="py-1 pr-3 text-noche-600">{c}</th>)}</tr></thead>
            <tbody>{tabla.filas.map((f, i) => <tr key={i} className="border-t border-slate-100">{f.map((c, j) => <td key={j} className="py-1 pr-3">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function BarrasHorizontales({ datos, clave, valor, alto }: { datos: Record<string, unknown>[]; clave: string; valor: string; alto?: number }) {
  return (
    <ResponsiveContainer width="100%" height={alto ?? Math.max(160, datos.length * 38)}>
      <BarChart data={datos} layout="vertical" margin={{ left: 8, right: 24 }} barCategoryGap={6}>
        <CartesianGrid horizontal={false} stroke={REJILLA} />
        <XAxis type="number" allowDecimals={false} {...eje} />
        <YAxis type="category" dataKey={clave} width={150} {...eje} tick={{ fontSize: 12, fill: TINTA }} />
        <Tooltip {...tooltipEstilo} cursor={{ fill: "#f1f5f9" }} />
        <Bar dataKey={valor} name="Recibidos" fill={SERIE_1} radius={[0, 4, 4, 0]} maxBarSize={22} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function GraficosDashboard({ i }: { i: Indicadores }) {
  const diaria = i.recaudacion_diaria.map((d) => ({ ...d, monto: Number(d.monto) }));
  const mensual = i.mensual.map((m) => ({ ...m, etiqueta: mes(m.mes), recaudacion: Number(m.recaudacion) }));
  const estados = i.por_estado.filter((e) => Number(e.cantidad) > 0).map((e) => ({ ...e, cantidad: Number(e.cantidad) }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <Panel titulo="Recaudación diaria (USD)" descripcion="Pagos simulados aprobados en el periodo seleccionado."
          tabla={{ cabecera: ["Fecha", "Monto"], filas: diaria.filter((d) => d.monto > 0).map((d) => [d.fecha, usd(d.monto)]) }}>
          <ResponsiveContainer width="100%" height={240}>
            <AreaChart data={diaria} margin={{ left: 0, right: 8 }}>
              <defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIE_1} stopOpacity={0.25} /><stop offset="100%" stopColor={SERIE_1} stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke={REJILLA} />
              <XAxis dataKey="fecha" tickFormatter={dia} minTickGap={28} {...eje} />
              <YAxis tickFormatter={(v) => usd(Number(v))} width={70} {...eje} />
              <Tooltip {...tooltipEstilo} labelFormatter={(l) => String(l)} formatter={(v) => [usd(Number(v)), "Recaudado"]} />
              <Area type="monotone" dataKey="monto" stroke={SERIE_1} strokeWidth={2} fill="url(#g1)" activeDot={{ r: 5 }} />
            </AreaChart>
          </ResponsiveContainer>
        </Panel>
      </div>

      <Panel titulo="Trámites por mes" descripcion="Recibidos frente a resueltos, últimos 12 meses."
        tabla={{ cabecera: ["Mes", "Recibidos", "Resueltos"], filas: mensual.map((m) => [m.etiqueta, m.recibidos, m.resueltos]) }}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={mensual} barGap={2} margin={{ left: -12, right: 8 }}>
            <CartesianGrid vertical={false} stroke={REJILLA} />
            <XAxis dataKey="etiqueta" {...eje} />
            <YAxis allowDecimals={false} {...eje} />
            <Tooltip {...tooltipEstilo} cursor={{ fill: "#f1f5f9" }} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: TINTA }} />
            <Bar dataKey="recibidos" name="Recibidos" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={18} />
            <Bar dataKey="resueltos" name="Resueltos" fill={SERIE_2} radius={[4, 4, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel titulo="Recaudación mensual (USD)" descripcion="Últimos 12 meses."
        tabla={{ cabecera: ["Mes", "Recaudación"], filas: mensual.map((m) => [m.etiqueta, usd(m.recaudacion)]) }}>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={mensual} margin={{ left: 0, right: 8 }}>
            <CartesianGrid vertical={false} stroke={REJILLA} />
            <XAxis dataKey="etiqueta" {...eje} />
            <YAxis tickFormatter={(v) => usd(Number(v))} width={70} {...eje} />
            <Tooltip {...tooltipEstilo} cursor={{ fill: "#f1f5f9" }} formatter={(v) => [usd(Number(v)), "Recaudado"]} />
            <Bar dataKey="recaudacion" fill={SERIE_1} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel titulo="Solicitudes por departamento" descripcion="Recibidas en el periodo."
        tabla={{ cabecera: ["Departamento", "Recibidos", "Pendientes"], filas: i.por_departamento.map((d) => [d.departamento, d.recibidos, d.pendientes]) }}>
        <BarrasHorizontales datos={i.por_departamento.map((d) => ({ ...d, recibidos: Number(d.recibidos) }))} clave="departamento" valor="recibidos" />
      </Panel>

      <Panel titulo="Solicitudes por tipo de servicio" descripcion="Recibidas en el periodo."
        tabla={{ cabecera: ["Servicio", "Recibidos"], filas: i.por_servicio.map((d) => [d.servicio, d.recibidos]) }}>
        <BarrasHorizontales datos={i.por_servicio.map((d) => ({ ...d, recibidos: Number(d.recibidos) }))} clave="servicio" valor="recibidos" />
      </Panel>

      <div className="lg:col-span-2">
        <Panel titulo="Expedientes por estado actual" descripcion="Distribución de todos los expedientes enviados (no depende del periodo)."
          tabla={{ cabecera: ["Estado", "Cantidad"], filas: estados.map((e) => [e.nombre, e.cantidad]) }}>
          <ResponsiveContainer width="100%" height={Math.max(160, estados.length * 34)}>
            <BarChart data={estados} layout="vertical" margin={{ left: 8, right: 24 }}>
              <CartesianGrid horizontal={false} stroke={REJILLA} />
              <XAxis type="number" allowDecimals={false} {...eje} />
              <YAxis type="category" dataKey="nombre" width={170} {...eje} tick={{ fontSize: 12, fill: TINTA }} />
              <Tooltip {...tooltipEstilo} cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="cantidad" name="Expedientes" fill={SERIE_1} radius={[0, 4, 4, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
