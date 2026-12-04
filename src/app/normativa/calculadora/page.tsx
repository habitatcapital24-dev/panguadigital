import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Calculator } from "lucide-react";
import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { buttonVariants } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { municipioActual } from "@/server/tenant";
import {
  ARANCELES_FIJOS, arancelHipoteca, arancelInscripcion, descuentoPredialUrbano, liquidarPredial, planillaAgua,
  type CategoriaAgua, type Liquidacion, type Zona,
} from "@/lib/calculos-pangua";
import { formatoUSD, ZONA_HORARIA } from "@/lib/format";

export const metadata: Metadata = { title: "Calculadora de valores de referencia" };

type Params = Record<string, string | string[] | undefined>;

/** Número positivo de un parámetro de la URL (máximo 1.000 millones); null si está vacío o no es válido. */
function numero(p: Params, clave: string): number | null {
  // Acepta "50.000,50", "50000.50" y "50000": con coma, el punto separa miles; sin coma, solo es decimal si le siguen 1 o 2 cifras.
  let v = String(p[clave] ?? "").trim();
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  else if (!/^\d+\.\d{1,2}$/.test(v)) v = v.replace(/\./g, "");
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(v)) return null;
  const n = Number(v);
  return n <= 1e9 ? n : null;
}
const opcion = <T extends string>(p: Params, clave: string, validas: readonly T[], porDefecto: T): T =>
  (validas as readonly string[]).includes(String(p[clave])) ? (p[clave] as T) : porDefecto;

const hoyISO = () => new Intl.DateTimeFormat("en-CA", { timeZone: ZONA_HORARIA }).format(new Date());

function Resultado({ titulo, l, nota }: { titulo: string; l: Liquidacion; nota?: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-xl bg-niebla p-4 text-sm" role="status">
      <p className="font-semibold text-noche">{titulo}: {formatoUSD(l.total)}</p>
      <ul className="mt-2 space-y-1">
        {l.lineas.map((x) => (
          <li key={x.concepto} className="flex justify-between gap-3">
            <span>{x.concepto}<span className="block text-xs text-noche-600">{x.base}</span></span>
            <span className="shrink-0 tabular-nums">{formatoUSD(x.valor)}</span>
          </li>
        ))}
      </ul>
      {nota && <p className="mt-2 text-xs text-noche-600">{nota}</p>}
    </div>
  );
}

const CAMPO = "mt-1 w-full";

/** Calculadora pública con las tablas de las ordenanzas de Pangua (predial, Registro de la Propiedad, agua potable). */
export default async function Calculadora({ searchParams }: { searchParams: Promise<Params> }) {
  if ((await municipioActual()).slug !== "pangua") notFound();
  const p = await searchParams;

  const avaluo = numero(p, "avaluo");
  const zona = opcion<Zona>(p, "zona", ["urbana", "rural"], "urbana");
  const predial = avaluo !== null ? liquidarPredial(avaluo, zona) : null;
  const descuento = zona === "urbana" ? descuentoPredialUrbano(hoyISO()) : 0;
  const impuestoUrbano = predial && zona === "urbana" ? predial.lineas[0].valor : 0;

  const cuantia = numero(p, "cuantia");
  const acto = opcion(p, "acto", ["transferencia", "hipoteca"] as const, "transferencia");
  const inscripcion = cuantia !== null && acto === "transferencia" ? arancelInscripcion(cuantia) : null;
  const hipoteca = cuantia !== null && acto === "hipoteca" ? arancelHipoteca(cuantia) : null;

  const m3 = numero(p, "m3");
  const categoria = opcion<CategoriaAgua>(p, "categoria", ["residencial", "comercial", "industrial"], "residencial");
  const agua = m3 !== null && m3 <= 100_000 ? planillaAgua(m3, categoria) : null;

  return (
    <>
      <EncabezadoPagina migas={[{ href: "/normativa", etiqueta: "Normativa de referencia" }, { href: "/normativa/calculadora", etiqueta: "Calculadora" }]}
        titulo="Calculadora de valores de referencia"
        descripcion="Estima el impuesto predial, los aranceles del Registro de la Propiedad y la planilla de agua con las tablas de las ordenanzas públicas de Pangua." />
      <div className="container max-w-3xl space-y-8 py-10 text-[0.95rem] leading-relaxed text-noche-700">
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          Valores de referencia calculados por un prototipo demostrativo, no por el GAD Municipal de Pangua. No son una liquidación
          oficial ni un título de crédito; el valor real lo determina el municipio.
        </p>

        <section aria-labelledby="calc-predial" className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="calc-predial" className="text-xl font-semibold text-noche">Impuesto predial 2026</h2>
          <form action="/normativa/calculadora#calc-predial" className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div><Label htmlFor="avaluo">Avalúo catastral (USD)</Label>
              <Input id="avaluo" name="avaluo" inputMode="decimal" required pattern="[0-9.,]{1,16}" defaultValue={avaluo ?? ""} className={CAMPO} /></div>
            <div><Label htmlFor="zona">Zona del predio</Label>
              <Select id="zona" name="zona" defaultValue={zona} className={CAMPO}><option value="urbana">Urbana</option><option value="rural">Rural</option></Select></div>
            <button className={buttonVariants()}><Calculator /> Calcular</button>
          </form>
          {predial && (
            <Resultado titulo="Carta de pago estimada" l={predial} nota={
              zona === "urbana"
                ? descuento > 0
                  ? `Si pagas hoy tienes ${descuento} % de descuento sobre el impuesto (${formatoUSD((impuestoUrbano * descuento) / 100)}); la tasa de seguridad no tiene descuento.`
                  : "Hoy no aplica descuento por pronto pago (solo de enero a junio). Desde julio se cobra el recargo de ley, que esta calculadora no incluye."
                : "Puedes pagar en dos dividendos (hasta el 1 de marzo y el 1 de septiembre). No incluye exenciones personales ni interés de mora."
            } />
          )}
        </section>

        <section aria-labelledby="calc-registro" className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="calc-registro" className="text-xl font-semibold text-noche">Aranceles del Registro de la Propiedad</h2>
          <form action="/normativa/calculadora#calc-registro" className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div><Label htmlFor="cuantia">Cuantía del acto o avalúo (USD)</Label>
              <Input id="cuantia" name="cuantia" inputMode="decimal" required pattern="[0-9.,]{1,16}" defaultValue={cuantia ?? ""} className={CAMPO} /></div>
            <div><Label htmlFor="acto">Tipo de inscripción</Label>
              <Select id="acto" name="acto" defaultValue={acto} className={CAMPO}>
                <option value="transferencia">Compraventa, donación, partición u otra transferencia</option>
                <option value="hipoteca">Hipoteca</option>
              </Select></div>
            <button className={buttonVariants()}><Calculator /> Calcular</button>
          </form>
          {inscripcion && (
            <div className="mt-4 rounded-xl bg-niebla p-4 text-sm" role="status">
              <p className="font-semibold text-noche">Arancel de inscripción: {formatoUSD(inscripcion.valor)}</p>
              <p className="mt-1">Tabla {inscripcion.tabla}, categoría {inscripcion.categoria}: {inscripcion.formula}.</p>
              {inscripcion.nota && <p className="mt-1 text-xs text-noche-600">{inscripcion.nota}</p>}
              <p className="mt-1 text-xs text-noche-600">Ord. N.º 152, arts. 33 y 34 d). Si la cuantía es indeterminada se usa el avalúo municipal.</p>
            </div>
          )}
          {hipoteca !== null && (
            <div className="mt-4 rounded-xl bg-niebla p-4 text-sm" role="status">
              <p className="font-semibold text-noche">Arancel de la hipoteca: {formatoUSD(hipoteca)}</p>
              <p className="mt-1 text-xs text-noche-600">USD 80 hasta USD 10.000 de avalúo y 0,50 % del excedente, máximo USD 5.000 (Ord. N.º 152, art. 34 h).</p>
            </div>
          )}
          <h3 className="mt-6 font-semibold text-noche">Valores fijos</h3>
          <table className="mt-2 w-full text-sm">
            <caption className="sr-only">Aranceles fijos del Registro de la Propiedad</caption>
            <thead><tr className="text-left text-xs text-noche-600"><th scope="col" className="py-1 font-medium">Acto</th><th scope="col" className="py-1 text-right font-medium">Valor</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {ARANCELES_FIJOS.map((a) => (
                <tr key={a.concepto}><td className="py-1.5 pr-3">{a.concepto} <span className="text-xs text-noche-600">({a.base})</span></td><td className="py-1.5 text-right tabular-nums">{formatoUSD(a.valor)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-noche-600">A los aranceles del Registro no se suman las tasas por servicios técnicos y administrativos (art. 46).</p>
        </section>

        <section aria-labelledby="calc-agua" className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 id="calc-agua" className="text-xl font-semibold text-noche">Planilla de agua potable</h2>
          <form action="/normativa/calculadora#calc-agua" className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div><Label htmlFor="m3">Consumo del mes (m³)</Label>
              <Input id="m3" name="m3" inputMode="decimal" required pattern="[0-9.,]{1,10}" defaultValue={m3 ?? ""} className={CAMPO} /></div>
            <div><Label htmlFor="categoria">Categoría</Label>
              <Select id="categoria" name="categoria" defaultValue={categoria} className={CAMPO}>
                <option value="residencial">Residencial o pública</option><option value="comercial">Comercial</option><option value="industrial">Industrial</option>
              </Select></div>
            <button className={buttonVariants()}><Calculator /> Calcular</button>
          </form>
          {agua && <Resultado titulo="Consumo de agua" l={agua} nota="Cálculo escalonado por rangos (interpretación por confirmar). No incluye alcantarillado ni otros rubros de la planilla." />}
        </section>
      </div>
    </>
  );
}
