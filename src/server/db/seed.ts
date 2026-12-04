import { createHash, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { PERMISOS, ROLES, type Rol } from "@/lib/auth/permissions";
import { cedulaFicticia } from "@/lib/validation/cedula";
import { sembrarHistorico } from "./seed-historico";
import {
  DEMO_PASSWORD, DEPARTAMENTOS, clasificarRequisito, FAQS, ID, MODULOS, NOTICIAS, PARROQUIAS, PREDIOS, TRAMITES, poligonoDemo, uid,
  type TramiteSeed,
} from "./seed-data";
import { pdfAdjuntoFicticio } from "@/server/documentos/pdf";
import { AJUSTES_PANGUA, CONOCIMIENTO_PANGUA, obligacionPredial2026, SBU_REFERENCIAL, TRAMITES_EXTRA_PANGUA } from "./normativa-pangua";

type Tx = Transaction | PGlite;
/** Guarda un archivo en el almacenamiento privado. Sin ella (bases en memoria de las pruebas) solo se crean las filas. */
type GuardarArchivo = (ruta: string, contenido: Uint8Array) => Promise<void>;

const ESTADOS = [
  ["borrador", "Borrador", "La solicitud aún no ha sido enviada.", false, 1],
  ["recibido", "Recibido", "La solicitud fue recibida y tiene número de expediente.", false, 2],
  ["en_revision", "En revisión", "Un funcionario está revisando la solicitud.", false, 3],
  ["observado", "Observado", "Se registraron observaciones que debes atender.", false, 4],
  ["pendiente_subsanacion", "Pendiente de subsanación", "Tienes un plazo para corregir o completar la información.", false, 5],
  ["pendiente_pago", "Pendiente de pago", "Debes realizar el pago correspondiente.", false, 6],
  ["aprobado", "Aprobado", "La solicitud fue aprobada.", false, 7],
  ["rechazado", "Rechazado", "La solicitud fue negada de forma motivada.", false, 8],
  ["finalizado", "Finalizado", "El expediente fue cerrado y archivado.", true, 9],
] as const;

/** [desde, hacia, actor, permiso] — reglas por defecto de cada municipio. */
const TRANSICIONES_BASE: [string, string, "ciudadano" | "funcionario" | "sistema", string | null][] = [
  ["borrador", "recibido", "ciudadano", null],
  ["recibido", "en_revision", "funcionario", "expedientes.revisar"],
  ["en_revision", "observado", "funcionario", "expedientes.observar"],
  ["observado", "pendiente_subsanacion", "funcionario", "expedientes.observar"],
  ["observado", "en_revision", "ciudadano", null],
  ["pendiente_subsanacion", "en_revision", "ciudadano", null],
  ["en_revision", "pendiente_pago", "funcionario", "expedientes.revisar"],
  ["pendiente_pago", "en_revision", "sistema", null],
  ["en_revision", "aprobado", "funcionario", "expedientes.aprobar"],
  ["en_revision", "rechazado", "funcionario", "expedientes.rechazar"],
  ["observado", "rechazado", "funcionario", "expedientes.rechazar"],
  ["aprobado", "finalizado", "funcionario", "documentos.emitir"],
  ["rechazado", "finalizado", "funcionario", "expedientes.revisar"],
];

type UsuarioSeed = { n: number; email: string; nombres: string; apellidos: string; rol: Rol; depto?: string; cargo?: string; cedula?: string; parroquia?: string };

const USUARIOS_PANGUA: UsuarioSeed[] = [
  { n: 1, email: "ciudadana@demo.pangua.test", nombres: "María", apellidos: "Demo Ficticia", rol: "ciudadano", cedula: cedulaFicticia("050000001"), parroquia: "PG-01" },
  { n: 2, email: "ciudadano2@demo.pangua.test", nombres: "Carlos", apellidos: "Prueba Ficticio", rol: "ciudadano", cedula: cedulaFicticia("050000002"), parroquia: "PG-01" },
  { n: 10, email: "admin@demo.pangua.test", nombres: "Ana", apellidos: "Administradora Demo", rol: "administrador_general", depto: "DADM", cargo: "Administradora general" },
  { n: 11, email: "direccion@demo.pangua.test", nombres: "Diego", apellidos: "Director Demo", rol: "direccion_administrativa", depto: "DADM", cargo: "Director administrativo" },
  { n: 12, email: "finanzas@demo.pangua.test", nombres: "Fernanda", apellidos: "Finanzas Demo", rol: "finanzas", depto: "DFIN", cargo: "Analista financiera" },
  { n: 13, email: "catastro@demo.pangua.test", nombres: "Camilo", apellidos: "Catastro Demo", rol: "catastro", depto: "DCAT", cargo: "Técnico de catastro" },
  { n: 14, email: "registro@demo.pangua.test", nombres: "Rosa", apellidos: "Registro Demo", rol: "registro_propiedad", depto: "DRP", cargo: "Analista registral" },
  { n: 15, email: "planificacion@demo.pangua.test", nombres: "Pablo", apellidos: "Planificación Demo", rol: "planificacion_urbanismo", depto: "DPU", cargo: "Arquitecto revisor" },
  { n: 16, email: "desarrollo@demo.pangua.test", nombres: "Daniela", apellidos: "Desarrollo Demo", rol: "desarrollo_productivo", depto: "DDP", cargo: "Técnica de desarrollo productivo" },
  { n: 17, email: "atencion@demo.pangua.test", nombres: "Andrés", apellidos: "Atención Demo", rol: "atencion_ciudadana", depto: "DAC", cargo: "Agente de atención ciudadana" },
  { n: 18, email: "auditor@demo.pangua.test", nombres: "Aurora", apellidos: "Auditora Demo", rol: "auditor", depto: "DADM", cargo: "Auditora interna" },
  { n: 19, email: "tecnologia@demo.pangua.test", nombres: "Tomás", apellidos: "Tecnología Demo", rol: "administrador_tecnologico", depto: "DTI", cargo: "Administrador de sistemas" },
];

const USUARIOS_VALLE: UsuarioSeed[] = [
  { n: 50, email: "ciudadano@demo.valleverde.test", nombres: "Valeria", apellidos: "Vecina Ficticia", rol: "ciudadano", cedula: cedulaFicticia("170000050"), parroquia: "VV-01" },
  { n: 51, email: "catastro@demo.valleverde.test", nombres: "Víctor", apellidos: "Catastro Valle", rol: "catastro", depto: "DCAT", cargo: "Técnico de catastro" },
];

export async function sembrar(db: PGlite, opciones: { historico?: boolean; guardarArchivo?: GuardarArchivo } = {}): Promise<void> {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  await db.transaction(async (tx) => {
    await sembrarCatalogosGlobales(tx);

    await sembrarMunicipio(tx, ID.pangua, {
      slug: "pangua", nombre: "Cantón Pangua", provincia: "Cotopaxi", parroquias: PARROQUIAS,
      tramites: tramitesPangua(), conocimiento: CONOCIMIENTO_PANGUA,
      contacto: { telefono: "(03) 000-0000 (demostrativo)", correo: "contacto@demo.pangua.test",
        direccion: "Dirección referencial — El Corazón, Pangua, Cotopaxi", horario: "Lunes a viernes, 08:00 a 17:00" },
    });
    await sembrarMunicipio(tx, ID.valleVerde, {
      slug: "valle-verde", nombre: "Cantón Valle Verde (ficticio)", provincia: "Provincia Demo",
      parroquias: [{ codigo: "VV-01", nombre: "Valle Verde Centro", tipo: "urbana", lat: -0.5, lng: -78.5 }],
      tramites: TRAMITES, conocimiento: [],
      contacto: { telefono: "(00) 000-0000", correo: "contacto@demo.valleverde.test", direccion: "Dirección ficticia", horario: "Lunes a viernes" },
    });

    for (const u of USUARIOS_PANGUA) await crearUsuario(tx, ID.pangua, u, hash);
    for (const u of USUARIOS_VALLE) await crearUsuario(tx, ID.valleVerde, u, hash);

    await sembrarCatastro(tx);
    await sembrarExpedientes(tx, opciones.guardarArchivo);
    if (opciones.historico) await sembrarHistorico(tx, hash);
  });
}

async function sembrarCatalogosGlobales(tx: Tx) {
  for (const [codigo, nombre, descripcion, esFinal, orden] of ESTADOS) {
    await tx.query("insert into estados_tramite (codigo, nombre, descripcion, es_final, orden) values ($1,$2,$3,$4,$5)",
      [codigo, nombre, descripcion, esFinal, orden]);
  }
  for (const [codigo, def] of Object.entries(PERMISOS)) {
    await tx.query("insert into permisos (codigo, descripcion, modulo) values ($1,$2,$3)", [codigo, def.descripcion, def.modulo]);
  }
  for (const [codigo, def] of Object.entries(ROLES)) {
    const { rows } = await tx.query<{ id: number }>(
      "insert into roles (codigo, nombre, descripcion, es_funcionario) values ($1,$2,$3,$4) returning id",
      [codigo, def.nombre, def.descripcion, def.esFuncionario]);
    for (const p of def.permisos) {
      await tx.query("insert into rol_permisos (rol_id, permiso_id) select $1, id from permisos where codigo = $2", [rows[0].id, p]);
    }
  }
}

type MunicipioOpts = {
  slug: string; nombre: string; provincia: string;
  parroquias: { codigo: string; nombre: string; tipo: string; lat: number; lng: number }[];
  contacto: Record<string, string>;
  tramites: TramiteSeed[];
  conocimiento: typeof CONOCIMIENTO_PANGUA;
};

/** Catálogo base con los ajustes normativos de Pangua y sus trámites propios. */
function tramitesPangua(): TramiteSeed[] {
  const ajustados = TRAMITES.map((t) => {
    const ajuste = AJUSTES_PANGUA[t.slug];
    return ajuste ? { ...t, ...ajuste } : t;
  });
  const posicion = ajustados.findIndex((t) => t.slug === "permiso-remodelacion") + 1;
  return [...ajustados.slice(0, posicion), ...TRAMITES_EXTRA_PANGUA, ...ajustados.slice(posicion)];
}

const unidadDe = (campo?: string) => (campo === "lotes" ? "lote" : campo?.includes("m2") ? "m²" : "unidad");

/** Texto del valor de un trámite para la base de conocimiento. */
function textoValor(t: TramiteSeed): string | null {
  if (!t.tasas?.length) return null;
  const partes = t.tasas.map((x) => {
    const valor = x.valorUnitario ? `USD ${x.valorUnitario.toFixed(2)} por ${unidadDe(x.campoBase)}` : `USD ${x.monto.toFixed(2)}`;
    const zona = x.zona ? ` (predio ${x.zona})` : "";
    return `${x.concepto}${zona}: ${valor}${x.formula ? ` (${x.formula})` : ""}`;
  });
  return t.normativa
    ? `Valor referencial con SBU USD ${SBU_REFERENCIAL.valor} (${SBU_REFERENCIAL.anio}): ${partes.join("; ")}. La liquidación oficial la emite el GAD.`
    : `Valor demostrativo: ${partes.join("; ")}.`;
}

async function sembrarMunicipio(tx: Tx, id: string, o: MunicipioOpts) {
  await tx.query("insert into municipios (id, slug, nombre, provincia) values ($1,$2,$3,$4)", [id, o.slug, o.nombre, o.provincia]);
  await tx.query(
    "insert into configuracion_municipal (municipio_id, marca, contacto, textos, modulos_activos) values ($1,$2,$3,$4,$5)",
    [id, { colorPrimario: "#166534", colorAcento: "#22C55E", logoAutorizado: null }, o.contacto,
      { eslogan: "Tu municipio, estés donde estés.", aviso: "PROTOTIPO DEMOSTRATIVO" }, MODULOS.map((m) => m.codigo)]);

  for (const p of o.parroquias) {
    await tx.query("insert into parroquias (municipio_id, codigo, nombre, tipo, centro_lat, centro_lng) values ($1,$2,$3,$4,$5,$6)",
      [id, p.codigo, p.nombre, p.tipo, p.lat, p.lng]);
  }
  const deptos = new Map<string, string>();
  for (const d of DEPARTAMENTOS) {
    const { rows } = await tx.query<{ id: string }>(
      "insert into departamentos (municipio_id, codigo, nombre) values ($1,$2,$3) returning id", [id, d.codigo, d.nombre]);
    deptos.set(d.codigo, rows[0].id);
  }
  const servicios = new Map<string, string>();
  for (const [i, m] of MODULOS.entries()) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into catalogo_servicios (municipio_id, codigo, nombre, descripcion, icono, orden, departamento_id)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`, [id, m.codigo, m.nombre, m.descripcion, m.icono, i + 1, deptos.get(m.depto)]);
    servicios.set(m.codigo, rows[0].id);
  }

  for (const [desde, hacia, actor, permiso] of TRANSICIONES_BASE) {
    await tx.query("insert into transiciones (municipio_id, desde_estado, hacia_estado, actor, permiso_requerido) values ($1,$2,$3,$4,$5)",
      [id, desde, hacia, actor, permiso]);
  }

  for (const t of o.tramites) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into tipos_tramite (municipio_id, servicio_id, departamento_id, slug, nombre, descripcion, palabras_clave, modalidad, plazo_dias_habiles, config)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id`,
      [id, servicios.get(t.modulo), deptos.get(t.depto), t.slug, t.nombre, t.descripcion, t.palabras, t.modalidad, t.plazo ?? null,
        { etapas: t.etapas ?? [], documento_resultado: t.documentoResultado ?? null, ruta_directa: t.rutaDirecta ?? null,
          normativa: t.normativa ?? null, sbu: t.normativa ? SBU_REFERENCIAL : null }]);
    const tipoId = rows[0].id;
    for (const [i, r] of t.requisitos.entries()) {
      const { esDocumento, obligatorio } = clasificarRequisito(r);
      await tx.query("insert into requisitos (municipio_id, tipo_tramite_id, descripcion, es_documento, obligatorio, orden) values ($1,$2,$3,$4,$5,$6)",
        [id, tipoId, r, esDocumento, obligatorio, i + 1]);
    }
    if (t.campos) {
      await tx.query("insert into formularios (municipio_id, tipo_tramite_id, esquema) values ($1,$2,$3)", [id, tipoId, { campos: t.campos }]);
    }
    for (const tasa of t.tasas ?? []) {
      await tx.query(
        `insert into tasas (municipio_id, tipo_tramite_id, codigo, concepto, monto, valor_unitario, campo_base, zona, formula, base_legal)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [id, tipoId, tasa.codigo, tasa.concepto, tasa.monto, tasa.valorUnitario ?? 0, tasa.campoBase ?? null, tasa.zona ?? null,
          tasa.formula ?? null, tasa.baseLegal ?? "Ordenanza demostrativa — valor referencial"]);
    }
    // La aprobación de permisos de construcción exige el permiso específico de urbanismo.
    if (t.slug === "permiso-construccion") {
      for (const hacia of ["aprobado", "rechazado"]) {
        await tx.query(
          "insert into transiciones (municipio_id, tipo_tramite_id, desde_estado, hacia_estado, actor, permiso_requerido) values ($1,$2,'en_revision',$3,'funcionario','urbanismo.aprobar')",
          [id, tipoId, hacia]);
      }
    }
    // Base de conocimiento generada desde la configuración validada (no texto libre inventado).
    const partes = [t.descripcion];
    if (t.requisitos.length) partes.push(`Requisitos: ${t.requisitos.join("; ")}.`);
    if (t.plazo) partes.push(`Plazo referencial: ${t.plazo} días hábiles.`);
    const valor = textoValor(t);
    if (valor) partes.push(valor);
    partes.push(t.modalidad === "en_linea" ? "Se puede solicitar en línea desde Mi Pangua." :
      t.modalidad === "informativo" ? "Es un servicio informativo." : "Estará disponible en línea próximamente.");
    await tx.query(
      `insert into base_conocimiento (municipio_id, titulo, contenido, fuente, ruta, etiquetas, validado)
       values ($1,$2,$3,$4,$5,$6,true)`,
      [id, t.nombre, partes.join(" "), t.normativa ?? `Catálogo de trámites demostrativo · ${t.nombre} (v1)`, `/tramites/${t.slug}`, t.palabras]);
  }
  for (const k of o.conocimiento) {
    await tx.query(
      "insert into base_conocimiento (municipio_id, titulo, contenido, fuente, ruta, etiquetas, validado) values ($1,$2,$3,$4,$5,$6,true)",
      [id, k.titulo, k.contenido, k.fuente, k.ruta, k.etiquetas]);
  }

  for (const [i, f] of FAQS.entries()) {
    await tx.query("insert into preguntas_frecuentes (municipio_id, pregunta, respuesta, modulo_codigo, orden) values ($1,$2,$3,$4,$5)",
      [id, f.pregunta, f.respuesta, f.modulo, i + 1]);
    await tx.query(
      "insert into base_conocimiento (municipio_id, titulo, contenido, fuente, ruta, etiquetas, validado) values ($1,$2,$3,$4,$5,$6,true)",
      [id, f.pregunta, f.respuesta, "Preguntas frecuentes demostrativas", "/#preguntas", []]);
  }
  await tx.query(
    "insert into base_conocimiento (municipio_id, titulo, contenido, fuente, ruta, etiquetas, validado) values ($1,$2,$3,$4,$5,$6,true)",
    [id, "Horario y contacto", `Horario de atención: ${o.contacto.horario}. Teléfono: ${o.contacto.telefono}. Correo: ${o.contacto.correo}. Dirección: ${o.contacto.direccion}.`,
      "Configuración municipal (demostrativa)", "/#contacto", ["horario", "contacto", "telefono", "atencion", "direccion"]]);

  for (const [i, n] of NOTICIAS.entries()) {
    await tx.query(
      "insert into noticias (municipio_id, slug, titulo, resumen, categoria, publicado_at) values ($1,$2,$3,$4,$5, now() - ($6 || ' days')::interval)",
      [id, n.slug, n.titulo, n.resumen, n.categoria, String(i * 9)]);
  }
}

async function crearUsuario(tx: Tx, municipioId: string, u: UsuarioSeed, hash: string) {
  const id = uid(u.n);
  const esFuncionario = ROLES[u.rol].esFuncionario;
  await tx.query("insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1,$2,$3,$4)",
    [id, u.email, hash, { municipio_id: municipioId, demo: true }]);
  await tx.query("insert into usuarios (id, municipio_id, email, nombres, apellidos, tipo) values ($1,$2,$3,$4,$5,$6)",
    [id, municipioId, u.email, u.nombres, u.apellidos, esFuncionario ? "funcionario" : "ciudadano"]);
  if (esFuncionario) {
    await tx.query(
      `insert into funcionarios (usuario_id, municipio_id, departamento_id, cargo)
       select $1, $2, d.id, $4 from departamentos d where d.municipio_id = $2 and d.codigo = $3`,
      [id, municipioId, u.depto, u.cargo]);
  } else {
    await tx.query(
      `insert into perfiles_ciudadanos (usuario_id, municipio_id, cedula, telefono, parroquia_id, acepta_terminos_at)
       select $1, $2, $3, '0990000000', p.id, now() from parroquias p where p.municipio_id = $2 and p.codigo = $4`,
      [id, municipioId, u.cedula, u.parroquia]);
  }
  await tx.query("insert into usuario_roles (usuario_id, rol_id, municipio_id) select $1, id, $2 from roles where codigo = $3",
    [id, municipioId, u.rol]);
}

async function sembrarCatastro(tx: Tx) {
  const predios = [
    ...PREDIOS.map((p) => ({ ...p, muni: ID.pangua })),
    { clave: "1701-01-001-0001", parroquia: "VV-01", zona: "urbana" as const, direccion: "Calle Ficticia 1", terreno: 300, construccion: 100,
      uso: "Residencial", lat: -0.5, lng: -78.5, titular: 50, titularNombre: "Valeria Vecina Ficticia", avaluoTerreno: 10000, avaluoConstruccion: 20000, muni: ID.valleVerde },
  ];
  for (const p of predios) {
    const { rows } = await tx.query<{ id: string }>(
      `insert into predios (municipio_id, parroquia_id, clave_catastral, direccion, zona, area_terreno_m2, area_construccion_m2, uso_suelo, geometria, linderos, centro_lat, centro_lng)
       select $1, pa.id, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12 from parroquias pa where pa.municipio_id = $1 and pa.codigo = $2 returning id`,
      [p.muni, p.parroquia, p.clave, p.direccion, p.zona, p.terreno, p.construccion, p.uso, poligonoDemo(p.lat, p.lng, p.terreno),
        { norte: "Predio colindante ficticio", sur: "Vía demostrativa", este: "Predio colindante ficticio", oeste: "Quebrada ficticia" }, p.lat, p.lng]);
    const predioId = rows[0].id;
    await tx.query(
      `insert into titularidades (municipio_id, predio_id, usuario_id, titular_nombre, desde, fundamento, verificada)
       values ($1,$2,$3,$4,'2018-03-15','Escritura demostrativa N.º 0000 — datos ficticios', true)`,
      [p.muni, predioId, p.titular ? uid(p.titular) : null, p.titularNombre]);
    for (const [anio, factor] of [[2025, 0.95], [2026, 1]] as const) {
      await tx.query("insert into avaluos (municipio_id, predio_id, anio, valor_terreno, valor_construccion) values ($1,$2,$3,$4,$5)",
        [p.muni, predioId, anio, Math.round(p.avaluoTerreno * factor), Math.round(p.avaluoConstruccion * factor)]);
    }
    const total = p.avaluoTerreno + p.avaluoConstruccion;
    // 2026 en Pangua: carta de pago según las ordenanzas del bienio 2026–2027; demás casos, valor demostrativo.
    const p2026 = obligacionPredial2026(p.muni, total, p.zona);
    await tx.query(
      `insert into obligaciones_tributarias (municipio_id, predio_id, usuario_id, concepto, anio, monto, vencimiento, estado, detalle, base_legal)
       values ($1,$2,$3,$4,2026,$5,'2026-12-31','pendiente',$6,$7),
              ($1,$2,$3,'Impuesto predial (valor demostrativo)',2025,$8,'2025-12-31','pagada',null,null)`,
      [p.muni, predioId, p.titular ? uid(p.titular) : null, p2026.concepto, p2026.monto, p2026.detalle, p2026.baseLegal, (total * 0.95 * 0.0012).toFixed(2)]);
  }
}

/** Expedientes de ejemplo con historial coherente (insertados como sistema). */
async function sembrarExpedientes(tx: Tx, guardarArchivo?: GuardarArchivo) {
  /** `falta`: requisito que se deja sin adjuntar (el que pide la observación). */
  type Ex = { muni: string; numero: string; codigo: string; slug: string; solicitante: number; clave: string; estados: string[];
    datos: Record<string, unknown>; asignado?: number; observacion?: { autor: number; texto: string }; falta?: RegExp };
  const lista: Ex[] = [
    { muni: ID.pangua, numero: "PAN-2026-000001", codigo: "DEMO2026", slug: "certificado-catastral", solicitante: 1, clave: "0501-01-001-0001",
      estados: ["borrador", "recibido", "en_revision"], datos: { uso: "Trámite bancario" }, asignado: 13 },
    { muni: ID.pangua, numero: "PAN-2026-000002", codigo: "OBSV2026", slug: "permiso-construccion", solicitante: 1, clave: "0501-01-002-0014",
      estados: ["borrador", "recibido", "en_revision", "observado"],
      datos: { tipo_obra: "Vivienda unifamiliar", area_construir_m2: 120, pisos: 2, profesional: "Arq. Ficticio Demo", descripcion: "Vivienda de dos plantas (ejemplo)." },
      asignado: 15, observacion: { autor: 15, texto: "Adjuntar planos estructurales firmados y corregir el retiro frontal (mínimo 3 m, valor demostrativo)." },
      falta: /^Planos arquitectónicos y estructurales/ },
    { muni: ID.pangua, numero: "PAN-2026-000003", codigo: "PAGO2026", slug: "certificado-gravamenes", solicitante: 2, clave: "0501-01-003-0007",
      estados: ["borrador", "recibido", "en_revision", "pendiente_pago"], datos: { finalidad: "Crédito" }, asignado: 14 },
    { muni: ID.valleVerde, numero: "VAL-2026-000001", codigo: "VALL2026", slug: "certificado-catastral", solicitante: 50, clave: "1701-01-001-0001",
      estados: ["borrador", "recibido"], datos: { uso: "Compraventa" } },
  ];

  for (const e of lista) {
    const estadoFinal = e.estados[e.estados.length - 1];
    // El envío coincide con el evento borrador → recibido; el borrador se creó una hora antes.
    const horasEnvio = (e.estados.length - 1) * 20;
    const { rows } = await tx.query<{ id: string }>(
      `insert into expedientes (municipio_id, numero, codigo_verificacion, tipo_tramite_id, solicitante_id, departamento_id, predio_id, estado, datos, asignado_a, monto_total, fecha_envio, fecha_limite, created_at)
       select $1, $2, $3, t.id, $5, t.departamento_id, p.id, $7, $8, $9,
              app.calcular_monto_tramite(t.id, $8, p.id),
              now() - ($10 || ' hours')::interval, current_date + 10, now() - ($10 || ' hours')::interval - interval '1 hour'
         from tipos_tramite t, predios p
        where t.municipio_id = $1 and t.slug = $4 and p.municipio_id = $1 and p.clave_catastral = $6
       returning id`,
      [e.muni, e.numero, e.codigo, e.slug, uid(e.solicitante), e.clave, estadoFinal, e.datos, e.asignado ? uid(e.asignado) : null, String(horasEnvio)]);
    const expId = rows[0].id;
    await adjuntarFicticios(tx, e.muni, expId, e.numero, uid(e.solicitante), e.falta, guardarArchivo);
    for (let k = 1; k < e.estados.length; k++) {
      const actor = k === 1 ? e.solicitante : (e.asignado ?? e.solicitante);
      const comentario = e.estados[k] === "observado" ? e.observacion?.texto : null;
      await tx.query(
        `insert into expediente_eventos (municipio_id, expediente_id, desde_estado, hacia_estado, actor_id, comentario, created_at)
         values ($1,$2,$3,$4,$5,$6, now() - ($7 || ' hours')::interval)`,
        [e.muni, expId, e.estados[k - 1], e.estados[k], uid(actor), comentario ?? null, String((e.estados.length - k) * 20)]);
    }
    // Observación y avisos con la misma hora que el evento que los origina.
    const horasDe = (estado: string) => String((e.estados.length - e.estados.indexOf(estado)) * 20);
    if (e.observacion) {
      await tx.query(`insert into observaciones (municipio_id, expediente_id, autor_id, texto, created_at)
                      values ($1,$2,$3,$4, now() - ($5 || ' hours')::interval)`,
        [e.muni, expId, uid(e.observacion.autor), e.observacion.texto, horasDe("observado")]);
      await tx.query(
        `insert into notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo, created_at)
         values ($1,$2,$3,'observacion','Tu trámite tiene observaciones',$4, now() - ($5 || ' hours')::interval)`,
        [e.muni, uid(e.solicitante), expId, `El expediente ${e.numero} tiene observaciones. Revísalas y subsana para continuar.`, horasDe("observado")]);
    }
    if (estadoFinal === "pendiente_pago") {
      await tx.query(
        `insert into notificaciones (municipio_id, usuario_id, expediente_id, tipo, titulo, cuerpo, created_at)
         values ($1,$2,$3,'pago_pendiente','Pago pendiente',$4, now() - ($5 || ' hours')::interval)`,
        [e.muni, uid(e.solicitante), expId, `El expediente ${e.numero} está pendiente de pago (simulado).`, horasDe("pendiente_pago")]);
    }
  }
  await tx.query(`insert into contadores_expediente (municipio_id, anio, ultimo) values ($1, 2026, 3), ($2, 2026, 1)`, [ID.pangua, ID.valleVerde]);
}

/**
 * Un envío real exige todos los documentos obligatorios (app.enviar_expediente), así que los expedientes
 * de ejemplo llevan adjuntos ficticios: un PDF de relleno por requisito, sin datos de nadie.
 */
async function adjuntarFicticios(tx: Tx, muni: string, expId: string, numero: string, propietario: string, falta: RegExp | undefined, guardar?: GuardarArchivo) {
  const requisitos = (await tx.query<{ id: string; descripcion: string; orden: number }>(
    `select r.id, r.descripcion, r.orden from requisitos r join expedientes e on e.tipo_tramite_id = r.tipo_tramite_id
      where e.id = $1 and r.es_documento and r.obligatorio order by r.orden`, [expId])).rows;
  for (const r of requisitos) {
    if (falta?.test(r.descripcion)) continue;
    const id = randomUUID();
    const ruta = `${muni}/semilla/${id}.pdf`;
    const contenido = guardar ? await pdfAdjuntoFicticio(r.descripcion, numero) : new TextEncoder().encode(`%PDF-1.4
% adjunto ficticio ${numero}
%%EOF
`);
    if (guardar) await guardar(ruta, contenido);
    await tx.query(
      `insert into documentos (id, municipio_id, expediente_id, propietario_id, requisito_id, tipo, nombre_archivo, mime, tamano_bytes, sha256, ruta_almacenamiento, created_at)
       select $1, $2, $3, $4, $5, 'requisito', $6, 'application/pdf', $7, $8, $9, e.created_at + interval '10 minutes' from expedientes e where e.id = $3`,
      [id, muni, expId, propietario, r.id, `adjunto-ficticio-${String(r.orden).padStart(2, "0")}.pdf`, contenido.byteLength,
        createHash("sha256").update(contenido).digest("hex"), ruta]);
  }
}
