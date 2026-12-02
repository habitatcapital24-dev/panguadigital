import Link from "next/link";
import { ArrowRight, Clock, FileSearch, Hammer, Mail, MapPin, Phone, Receipt, ScrollText, Search, ShieldCheck, Smartphone, Store, UserRound } from "lucide-react";
import { municipioActual } from "@/server/tenant";
import { datosPortada, listarServicios } from "@/server/queries";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { IconoModulo } from "@/components/ui/icono";
import { formatoFecha } from "@/lib/format";

const ACCESOS = [
  { href: "/tramites/pago-impuesto-predial", etiqueta: "Pagar impuesto predial", icono: Receipt },
  { href: "/tramites/permiso-construccion", etiqueta: "Permiso de construcción", icono: Hammer },
  { href: "/tramites/certificado-gravamenes", etiqueta: "Certificado de gravámenes", icono: ScrollText },
  { href: "/tramites/certificado-catastral", etiqueta: "Certificado catastral", icono: FileSearch },
  { href: "/tramites/patente-municipal", etiqueta: "Patente municipal", icono: Store },
  { href: "/mi-pangua", etiqueta: "Mi Pangua", icono: UserRound },
];

const POPULARES = ["impuesto predial", "permiso de construcción", "gravámenes", "patente"];

export default async function Inicio() {
  const municipio = await municipioActual();
  const [servicios, { noticias, faqs }] = await Promise.all([listarServicios(municipio.id), datosPortada(municipio.id)]);
  const c = municipio.contacto;

  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-institucional-900 via-institucional to-noche text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-acento/20 blur-3xl" />
        <div className="container relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.25fr_1fr] lg:items-center">
          <div className="animate-subir">
            <Badge tono="oscuro" className="mb-5 bg-white/10 text-white ring-1 ring-white/20">{municipio.nombre} · {municipio.provincia}</Badge>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              Tu municipio,<br /><span className="text-acento">estés donde estés.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-green-50/90">
              Consulta, solicita y realiza tus trámites municipales desde cualquier lugar.
            </p>

            <form action="/buscar" method="get" role="search" className="mt-8 max-w-xl">
              <label htmlFor="q" className="sr-only">Buscar un trámite</label>
              <div className="flex rounded-2xl bg-white p-1.5 shadow-xl">
                <Search aria-hidden="true" className="ml-3 size-5 self-center text-slate-400" />
                <input id="q" name="q" type="search" required minLength={2} maxLength={100}
                  placeholder="¿Qué trámite necesitas? Ej.: permiso de construcción"
                  className="h-12 min-w-0 flex-1 bg-transparent px-3 text-base text-noche placeholder:text-slate-400 focus-visible:ring-0 focus-visible:ring-offset-0" />
                <button type="submit" className={buttonVariants({ variant: "primario", size: "md" })}>Buscar</button>
              </div>
            </form>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-green-50/80">
              <span>Más buscados:</span>
              {POPULARES.map((p) => (
                <Link key={p} href={`/buscar?q=${encodeURIComponent(p)}`} className="rounded-full bg-white/10 px-3 py-1 hover:bg-white/20">{p}</Link>
              ))}
            </p>
          </div>

          <Card className="border-white/10 bg-white/95 text-noche backdrop-blur animate-subir">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-xl"><FileSearch aria-hidden="true" className="size-5 text-institucional" /> Consulta el estado de tu trámite</CardTitle>
              <CardDescription>Usa el número de expediente y el código de verificación de tu comprobante.</CardDescription>
            </CardHeader>
            <form action="/consulta" method="get" className="grid gap-3 px-5 pb-6 sm:px-6">
              <div>
                <label htmlFor="numero" className="mb-1 block text-sm font-semibold">Número de expediente</label>
                <input id="numero" name="numero" required placeholder="PAN-2026-000001" autoComplete="off"
                  className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase placeholder:normal-case" />
              </div>
              <div>
                <label htmlFor="codigo" className="mb-1 block text-sm font-semibold">Código de verificación</label>
                <input id="codigo" name="codigo" required placeholder="8 caracteres" autoComplete="off" maxLength={8}
                  className="h-12 w-full rounded-xl border border-slate-300 px-4 uppercase placeholder:normal-case" />
              </div>
              <button type="submit" className={buttonVariants({ variant: "primario", size: "lg" })}>Consultar</button>
              <p className="text-xs text-noche-600">Ejemplo demostrativo: <code className="font-semibold">PAN-2026-000001</code> / <code className="font-semibold">DEMO2026</code></p>
            </form>
          </Card>
        </div>
      </section>

      {/* ACCESOS RÁPIDOS */}
      <section aria-labelledby="accesos" className="container -mt-px py-10">
        <h2 id="accesos" className="sr-only">Accesos rápidos</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ACCESOS.map(({ href, etiqueta, icono: I }) => (
            <li key={href}>
              <Link href={href} className="flex h-full min-h-[104px] flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-tarjeta transition hover:-translate-y-0.5 hover:border-institucional/40">
                <span className="flex size-10 items-center justify-center rounded-xl bg-institucional-50 text-institucional"><I aria-hidden="true" className="size-5" /></span>
                <span className="text-sm font-semibold leading-snug">{etiqueta}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* MÓDULOS */}
      <section aria-labelledby="modulos" className="seccion bg-niebla">
        <div className="container">
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="etiqueta-seccion">Servicios municipales</p>
              <h2 id="modulos" className="mt-2 text-3xl font-bold sm:text-4xl">Todo tu municipio en un solo lugar</h2>
            </div>
            <Link href="/servicios" className={buttonVariants({ variant: "contorno" })}>Ver catálogo completo <ArrowRight /></Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {servicios.map((s) => (
              <li key={s.codigo}>
                <Link href={s.codigo === "asistente-ia" ? "/servicios/asistente-ia" : `/servicios/${s.codigo}`}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-tarjeta transition hover:-translate-y-0.5 hover:border-institucional/40">
                  <span className="mb-4 flex size-12 items-center justify-center rounded-xl bg-institucional text-white transition group-hover:bg-acento group-hover:text-noche">
                    <IconoModulo nombre={s.icono} className="size-6" />
                  </span>
                  <h3 className="text-lg font-semibold leading-snug">{s.nombre}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-noche-600">{s.descripcion}</p>
                  {s.total > 0 && (
                    <p className="mt-4 text-xs font-semibold text-institucional">
                      {s.total} {s.total === 1 ? "servicio" : "servicios"}{s.en_linea > 0 ? ` · ${s.en_linea} en línea` : ""}
                    </p>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* BENEFICIOS */}
      <section aria-labelledby="como" className="seccion">
        <div className="container">
          <h2 id="como" className="text-center text-3xl font-bold">Menos filas, más tiempo para ti</h2>
          <ul className="mx-auto mt-10 grid max-w-5xl gap-6 sm:grid-cols-3">
            {[
              { i: Smartphone, t: "Desde tu celular", d: "Diseñado para funcionar en teléfonos y conexiones lentas." },
              { i: Clock, t: "Seguimiento en línea", d: "Mira en qué etapa está tu trámite y recibe avisos de cada cambio." },
              { i: ShieldCheck, t: "Tus datos protegidos", d: "Cada persona accede solo a su información; todo queda registrado." },
            ].map(({ i: I, t, d }) => (
              <li key={t} className="text-center">
                <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-institucional-50 text-institucional"><I aria-hidden="true" className="size-7" /></span>
                <h3 className="mt-4 text-lg font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-noche-600">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* NOTICIAS */}
      <section id="noticias" aria-labelledby="titulo-noticias" className="seccion scroll-mt-28 bg-niebla">
        <div className="container">
          <p className="etiqueta-seccion">Noticias y comunicados</p>
          <h2 id="titulo-noticias" className="mt-2 text-3xl font-bold">Comunicados demostrativos</h2>
          <ul className="mt-8 grid gap-4 md:grid-cols-3">
            {noticias.map((n) => (
              <li key={n.slug}>
                <Card className="h-full">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tono="verde">{n.categoria}</Badge>
                      <time dateTime={new Date(n.publicado_at).toISOString()} className="text-xs text-noche-600">{formatoFecha(n.publicado_at)}</time>
                    </div>
                    <CardTitle className="mt-2">{n.titulo}</CardTitle>
                    <CardDescription>{n.resumen}</CardDescription>
                  </CardHeader>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section id="preguntas" aria-labelledby="titulo-faq" className="seccion scroll-mt-28">
        <div className="container max-w-3xl">
          <p className="etiqueta-seccion text-center">Ayuda</p>
          <h2 id="titulo-faq" className="mt-2 text-center text-3xl font-bold">Preguntas frecuentes</h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-2xl border border-slate-200">
            {faqs.map((f) => (
              <details key={f.pregunta} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg text-base font-semibold">
                  {f.pregunta}
                  <span aria-hidden="true" className="text-xl text-institucional transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-noche-600">{f.respuesta}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CONTACTO */}
      <section id="contacto" aria-labelledby="titulo-contacto" className="seccion scroll-mt-28 bg-niebla">
        <div className="container">
          <p className="etiqueta-seccion">Contacto</p>
          <h2 id="titulo-contacto" className="mt-2 text-3xl font-bold">¿Necesitas ayuda adicional?</h2>
          <p className="mt-2 text-sm text-noche-600">Datos de contacto configurables por municipio (valores demostrativos).</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { i: Phone, t: "Teléfono", v: c.telefono },
              { i: Mail, t: "Correo", v: c.correo },
              { i: MapPin, t: "Dirección", v: c.direccion },
              { i: Clock, t: "Horario", v: c.horario },
            ].map(({ i: I, t, v }) => (
              <li key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
                <I aria-hidden="true" className="size-5 text-institucional" />
                <h3 className="mt-3 text-sm font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-noche-600">{v ?? "—"}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
