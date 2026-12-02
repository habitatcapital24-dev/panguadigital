/**
 * Matriz de roles y permisos — FUENTE ÚNICA DE VERDAD.
 * El seed la escribe en las tablas roles / permisos / rol_permisos y las
 * políticas RLS consultan esas tablas vía app.tiene_permiso().
 * Las pruebas (tests/permissions.test.ts) verifican la separación de funciones.
 */

export const PERMISOS = {
  "catastro.ver": { modulo: "catastro", descripcion: "Consultar predios, titulares y avalúos del municipio" },
  "catastro.editar": { modulo: "catastro", descripcion: "Actualizar información predial y registrar historial" },
  "registro.ver": { modulo: "registro", descripcion: "Consultar solicitudes del Registro de la Propiedad" },
  "registro.emitir": { modulo: "registro", descripcion: "Emitir certificados registrales demostrativos" },
  "finanzas.ver": { modulo: "finanzas", descripcion: "Consultar obligaciones, pagos y recaudación" },
  "finanzas.conciliar": { modulo: "finanzas", descripcion: "Conciliar pagos simulados" },
  "tasas.configurar": { modulo: "finanzas", descripcion: "Configurar tasas y valores" },
  "urbanismo.revisar": { modulo: "urbanismo", descripcion: "Revisar trámites de construcción y urbanismo" },
  "urbanismo.aprobar": { modulo: "urbanismo", descripcion: "Aprobar o negar permisos de construcción" },
  "desarrollo.gestionar": { modulo: "negocios", descripcion: "Gestionar patentes y actividades económicas" },
  "inversiones.ver": { modulo: "inversiones", descripcion: "Consultar y dar seguimiento a proyectos de inversión" },
  "expedientes.ver_todos": { modulo: "expedientes", descripcion: "Ver todos los expedientes del municipio" },
  "expedientes.ver_departamento": { modulo: "expedientes", descripcion: "Ver expedientes del propio departamento" },
  "expedientes.asignar": { modulo: "expedientes", descripcion: "Asignar expedientes a funcionarios" },
  "expedientes.revisar": { modulo: "expedientes", descripcion: "Tomar expedientes en revisión y solicitar pago" },
  "expedientes.observar": { modulo: "expedientes", descripcion: "Registrar observaciones" },
  "expedientes.aprobar": { modulo: "expedientes", descripcion: "Aprobar expedientes (genérico)" },
  "expedientes.rechazar": { modulo: "expedientes", descripcion: "Rechazar expedientes con motivación" },
  "documentos.emitir": { modulo: "documentos", descripcion: "Emitir documentos demostrativos y archivar" },
  "ciudadanos.ver": { modulo: "atencion", descripcion: "Consultar perfiles ciudadanos" },
  "atencion.responder": { modulo: "atencion", descripcion: "Responder consultas derivadas por el asistente" },
  "usuarios.gestionar": { modulo: "administracion", descripcion: "Gestionar cuentas de usuario" },
  "roles.asignar": { modulo: "administracion", descripcion: "Asignar roles a funcionarios" },
  "configuracion.gestionar": { modulo: "administracion", descripcion: "Configurar servicios, requisitos, plazos y contenidos" },
  "auditoria.ver": { modulo: "auditoria", descripcion: "Consultar el registro de auditoría" },
  "reportes.ver": { modulo: "reportes", descripcion: "Ver reportes y dashboard ejecutivo" },
  "reportes.exportar": { modulo: "reportes", descripcion: "Exportar reportes" },
  "sistema.administrar": { modulo: "sistema", descripcion: "Administración técnica de la plataforma" },
} as const;

export type Permiso = keyof typeof PERMISOS;

type RolDef = { nombre: string; descripcion: string; esFuncionario: boolean; permisos: readonly Permiso[] };

export const ROLES = {
  ciudadano: {
    nombre: "Ciudadano",
    descripcion: "Persona usuaria del portal Mi Pangua",
    esFuncionario: false,
    permisos: [],
  },
  administrador_general: {
    nombre: "Administrador general",
    descripcion: "Gobierno de la plataforma: usuarios, roles, configuración y supervisión. No resuelve trámites.",
    esFuncionario: true,
    permisos: ["expedientes.ver_todos", "expedientes.asignar", "usuarios.gestionar", "roles.asignar",
      "configuracion.gestionar", "reportes.ver", "reportes.exportar", "ciudadanos.ver", "inversiones.ver"],
  },
  direccion_administrativa: {
    nombre: "Dirección administrativa",
    descripcion: "Supervisión y asignación de expedientes; acceso a reportes.",
    esFuncionario: true,
    permisos: ["expedientes.ver_todos", "expedientes.asignar", "reportes.ver", "reportes.exportar", "ciudadanos.ver", "inversiones.ver"],
  },
  finanzas: {
    nombre: "Finanzas",
    descripcion: "Recaudación, pagos simulados, conciliación y tasas.",
    esFuncionario: true,
    permisos: ["finanzas.ver", "finanzas.conciliar", "tasas.configurar", "expedientes.ver_departamento", "reportes.ver"],
  },
  catastro: {
    nombre: "Catastro",
    descripcion: "Gestión predial, avalúos y certificados catastrales.",
    esFuncionario: true,
    permisos: ["catastro.ver", "catastro.editar", "expedientes.ver_departamento", "expedientes.revisar",
      "expedientes.observar", "expedientes.aprobar", "expedientes.rechazar", "documentos.emitir"],
  },
  registro_propiedad: {
    nombre: "Registro de la Propiedad",
    descripcion: "Certificados registrales (simulados; sin integración oficial).",
    esFuncionario: true,
    permisos: ["registro.ver", "registro.emitir", "catastro.ver", "expedientes.ver_departamento", "expedientes.revisar",
      "expedientes.observar", "expedientes.aprobar", "expedientes.rechazar", "documentos.emitir"],
  },
  planificacion_urbanismo: {
    nombre: "Planificación y urbanismo",
    descripcion: "Permisos de construcción, regulación urbana, fraccionamientos y legalización.",
    esFuncionario: true,
    permisos: ["urbanismo.revisar", "urbanismo.aprobar", "catastro.ver", "expedientes.ver_departamento",
      "expedientes.revisar", "expedientes.observar", "expedientes.aprobar", "expedientes.rechazar", "documentos.emitir"],
  },
  desarrollo_productivo: {
    nombre: "Desarrollo productivo",
    descripcion: "Patentes, emprendimientos y ventanilla de inversiones.",
    esFuncionario: true,
    permisos: ["desarrollo.gestionar", "inversiones.ver", "expedientes.ver_departamento", "expedientes.revisar",
      "expedientes.observar", "expedientes.aprobar", "expedientes.rechazar", "documentos.emitir"],
  },
  atencion_ciudadana: {
    nombre: "Atención ciudadana",
    descripcion: "Orientación, recepción y derivación de consultas.",
    esFuncionario: true,
    permisos: ["expedientes.ver_todos", "ciudadanos.ver", "atencion.responder", "expedientes.asignar"],
  },
  auditor: {
    nombre: "Auditor",
    descripcion: "Solo lectura: auditoría, expedientes y reportes.",
    esFuncionario: true,
    permisos: ["auditoria.ver", "expedientes.ver_todos", "reportes.ver", "reportes.exportar", "finanzas.ver", "catastro.ver"],
  },
  administrador_tecnologico: {
    nombre: "Administrador tecnológico",
    descripcion: "Operación técnica y cuentas. Sin acceso al contenido de expedientes ni a decisiones.",
    esFuncionario: true,
    permisos: ["sistema.administrar", "usuarios.gestionar", "configuracion.gestionar"],
  },
} as const satisfies Record<string, RolDef>;

export type Rol = keyof typeof ROLES;

export const ROLES_FUNCIONARIO = (Object.keys(ROLES) as Rol[]).filter((r) => ROLES[r].esFuncionario);

/** Permisos efectivos de un conjunto de roles. */
export function permisosDe(roles: readonly string[]): Set<Permiso> {
  const out = new Set<Permiso>();
  for (const r of roles) {
    const def = (ROLES as Record<string, RolDef>)[r];
    if (def) for (const p of def.permisos) out.add(p);
  }
  return out;
}

export function tienePermiso(roles: readonly string[], permiso: Permiso): boolean {
  return permisosDe(roles).has(permiso);
}

/** Permisos que deciden sobre el fondo de un trámite (no deben combinarse con auditoría). */
export const PERMISOS_DE_DECISION: readonly Permiso[] = [
  "expedientes.aprobar", "expedientes.rechazar", "urbanismo.aprobar", "registro.emitir", "documentos.emitir",
];
