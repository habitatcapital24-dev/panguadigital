-- =====================================================================
-- PANGUA DIGITAL · 0001 · Esquema base multi-tenant
-- Compatible con Supabase (PostgreSQL 15+). Todas las tablas de negocio
-- llevan municipio_id para aislamiento entre municipios (ver 0002 RLS).
-- =====================================================================

create schema if not exists app;

-- Trigger genérico de updated_at
create or replace function app.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- MUNICIPIOS Y CONFIGURACIÓN
-- ---------------------------------------------------------------------
create table public.municipios (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  nombre        text not null,
  provincia     text,
  pais          text not null default 'Ecuador',
  dominio       text unique,
  zona_horaria  text not null default 'America/Guayaquil',
  moneda        char(3) not null default 'USD',
  es_demo       boolean not null default true,
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.configuracion_municipal (
  municipio_id    uuid primary key references public.municipios(id) on delete cascade,
  marca           jsonb not null default '{}'::jsonb,   -- colores, logo autorizado (url) o null
  contacto        jsonb not null default '{}'::jsonb,   -- teléfono, correo, dirección, horario
  textos          jsonb not null default '{}'::jsonb,   -- eslogan, avisos
  modulos_activos text[] not null default '{}',
  updated_at      timestamptz not null default now()
);

create table public.parroquias (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  codigo        text not null,
  nombre        text not null,
  tipo          text not null check (tipo in ('urbana', 'rural')),
  centro_lat    numeric(9,6),
  centro_lng    numeric(9,6),
  created_at    timestamptz not null default now(),
  unique (municipio_id, codigo),
  unique (municipio_id, nombre)
);

create table public.departamentos (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  codigo        text not null,
  nombre        text not null,
  descripcion   text,
  activo        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (municipio_id, codigo)
);

-- ---------------------------------------------------------------------
-- IDENTIDAD, ROLES Y PERMISOS
-- roles y permisos son un catálogo global de la plataforma; la asignación
-- (usuario_roles) es siempre por municipio.
-- ---------------------------------------------------------------------
create table public.roles (
  id              smallserial primary key,
  codigo          text not null unique,
  nombre          text not null,
  descripcion     text,
  es_funcionario  boolean not null default true
);

create table public.permisos (
  id           smallserial primary key,
  codigo       text not null unique check (codigo ~ '^[a-z_]+\.[a-z_]+$'),
  descripcion  text not null,
  modulo       text not null
);

create table public.rol_permisos (
  rol_id      smallint not null references public.roles(id) on delete cascade,
  permiso_id  smallint not null references public.permisos(id) on delete cascade,
  primary key (rol_id, permiso_id)
);

create table public.usuarios (
  id              uuid primary key references auth.users(id) on delete cascade,
  municipio_id    uuid not null references public.municipios(id) on delete restrict,
  email           text not null check (email = lower(email)),
  nombres         text not null check (char_length(nombres) between 1 and 80),
  apellidos       text not null check (char_length(apellidos) between 1 and 80),
  tipo            text not null check (tipo in ('ciudadano', 'funcionario')),
  estado          text not null default 'activo' check (estado in ('activo', 'suspendido')),
  mfa_habilitado  boolean not null default false,
  ultimo_acceso   timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (municipio_id, email)
);

create table public.perfiles_ciudadanos (
  usuario_id               uuid primary key references public.usuarios(id) on delete cascade,
  municipio_id             uuid not null references public.municipios(id) on delete cascade,
  cedula                   text not null check (cedula ~ '^[0-9]{10}$'),
  telefono                 text check (telefono ~ '^\+?[0-9 ]{7,15}$'),
  direccion                text,
  parroquia_id             uuid references public.parroquias(id) on delete set null,
  preferencias_privacidad  jsonb not null default '{"notificaciones_correo": true, "directorio_comercial": false}'::jsonb,
  acepta_terminos_at       timestamptz not null,
  updated_at               timestamptz not null default now(),
  unique (municipio_id, cedula)
);

create table public.funcionarios (
  usuario_id       uuid primary key references public.usuarios(id) on delete cascade,
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  departamento_id  uuid references public.departamentos(id) on delete set null,
  cargo            text not null,
  activo           boolean not null default true,
  created_at       timestamptz not null default now()
);

create table public.usuario_roles (
  usuario_id    uuid not null references public.usuarios(id) on delete cascade,
  rol_id        smallint not null references public.roles(id) on delete restrict,
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  asignado_por  uuid references public.usuarios(id) on delete set null,
  created_at    timestamptz not null default now(),
  primary key (usuario_id, rol_id)
);

-- ---------------------------------------------------------------------
-- CATASTRO Y PROPIEDADES
-- ---------------------------------------------------------------------
create table public.predios (
  id                    uuid primary key default gen_random_uuid(),
  municipio_id          uuid not null references public.municipios(id) on delete cascade,
  parroquia_id          uuid not null references public.parroquias(id) on delete restrict,
  clave_catastral       text not null,
  direccion             text,
  zona                  text not null check (zona in ('urbana', 'rural')),
  area_terreno_m2       numeric(14,2) not null check (area_terreno_m2 > 0),
  area_construccion_m2  numeric(14,2) not null default 0 check (area_construccion_m2 >= 0),
  uso_suelo             text not null,
  geometria             jsonb,          -- GeoJSON Polygon (WGS84) — datos ficticios
  linderos              jsonb not null default '{}'::jsonb,
  centro_lat            numeric(9,6),
  centro_lng            numeric(9,6),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (municipio_id, clave_catastral)
);

-- Titularidad autorizada: vincula predio con un usuario de la plataforma.
-- Los datos del titular son personales: RLS restringe su lectura.
create table public.titularidades (
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  predio_id        uuid not null references public.predios(id) on delete cascade,
  usuario_id       uuid references public.usuarios(id) on delete set null,
  titular_nombre   text not null,
  porcentaje       numeric(5,2) not null default 100 check (porcentaje > 0 and porcentaje <= 100),
  desde            date not null,
  hasta            date,
  fundamento       text not null,     -- p. ej. "Escritura demostrativa N.º …"
  verificada       boolean not null default false,
  created_at       timestamptz not null default now(),
  check (hasta is null or hasta >= desde)
);

create table public.avaluos (
  id                  uuid primary key default gen_random_uuid(),
  municipio_id        uuid not null references public.municipios(id) on delete cascade,
  predio_id           uuid not null references public.predios(id) on delete cascade,
  anio                smallint not null check (anio between 2000 and 2100),
  valor_terreno       numeric(14,2) not null check (valor_terreno >= 0),
  valor_construccion  numeric(14,2) not null default 0 check (valor_construccion >= 0),
  valor_total         numeric(14,2) generated always as (valor_terreno + valor_construccion) stored,
  created_at          timestamptz not null default now(),
  unique (predio_id, anio)
);

create table public.predio_historial (
  id              bigserial primary key,
  municipio_id    uuid not null references public.municipios(id) on delete cascade,
  predio_id       uuid not null references public.predios(id) on delete cascade,
  campo           text not null,
  valor_anterior  text,
  valor_nuevo     text,
  motivo          text not null,
  usuario_id      uuid references public.usuarios(id) on delete set null,
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- CATÁLOGO DE SERVICIOS Y MOTOR DE TRÁMITES
-- ---------------------------------------------------------------------
create table public.catalogo_servicios (      -- los 8 módulos, configurables por municipio
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  codigo           text not null check (codigo ~ '^[a-z0-9-]{2,40}$'),
  nombre           text not null,
  descripcion      text not null,
  icono            text not null default 'file-text',
  orden            smallint not null default 0,
  departamento_id  uuid references public.departamentos(id) on delete set null,
  activo           boolean not null default true,
  unique (municipio_id, codigo)
);

create table public.tipos_tramite (
  id                  uuid primary key default gen_random_uuid(),
  municipio_id        uuid not null references public.municipios(id) on delete cascade,
  servicio_id         uuid not null references public.catalogo_servicios(id) on delete cascade,
  departamento_id     uuid references public.departamentos(id) on delete set null,
  slug                text not null check (slug ~ '^[a-z0-9-]{2,60}$'),
  nombre              text not null,
  descripcion         text not null,
  palabras_clave      text[] not null default '{}',
  modalidad           text not null default 'en_linea' check (modalidad in ('en_linea', 'informativo', 'proximamente')),
  plazo_dias_habiles  smallint check (plazo_dias_habiles > 0),
  config              jsonb not null default '{}'::jsonb,   -- etapas, documento resultado, reglas
  version             integer not null default 1,
  activo              boolean not null default true,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (municipio_id, slug)
);

create table public.requisitos (
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  tipo_tramite_id  uuid not null references public.tipos_tramite(id) on delete cascade,
  descripcion      text not null,
  es_documento     boolean not null default true,
  obligatorio      boolean not null default true,
  orden            smallint not null default 0
);

create table public.formularios (
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  tipo_tramite_id  uuid not null references public.tipos_tramite(id) on delete cascade,
  version          integer not null default 1,
  esquema          jsonb not null,          -- lista de campos (ver src/lib/validation/tramite-config.ts)
  activo           boolean not null default true,
  created_at       timestamptz not null default now(),
  unique (tipo_tramite_id, version)
);

create table public.tasas (
  id               uuid primary key default gen_random_uuid(),
  municipio_id     uuid not null references public.municipios(id) on delete cascade,
  tipo_tramite_id  uuid references public.tipos_tramite(id) on delete cascade,
  codigo           text not null,
  concepto         text not null,
  monto            numeric(12,2) not null check (monto >= 0),
  base_legal       text,                    -- ordenanza aplicable (demostrativa)
  vigente_desde    date not null default current_date,
  unique (municipio_id, codigo)
);

create table public.estados_tramite (
  codigo       text primary key,
  nombre       text not null,
  descripcion  text not null,
  es_final     boolean not null default false,
  orden        smallint not null
);

-- Reglas de transición. tipo_tramite_id NULL = regla por defecto del municipio.
create table public.transiciones (
  id                 uuid primary key default gen_random_uuid(),
  municipio_id       uuid not null references public.municipios(id) on delete cascade,
  tipo_tramite_id    uuid references public.tipos_tramite(id) on delete cascade,
  desde_estado       text not null references public.estados_tramite(codigo),
  hacia_estado       text not null references public.estados_tramite(codigo),
  actor              text not null check (actor in ('ciudadano', 'funcionario', 'sistema')),
  permiso_requerido  text references public.permisos(codigo),
  check (desde_estado <> hacia_estado),
  check (actor <> 'funcionario' or permiso_requerido is not null)
);
create unique index transiciones_unicas on public.transiciones
  (municipio_id, coalesce(tipo_tramite_id, '00000000-0000-0000-0000-000000000000'::uuid), desde_estado, hacia_estado);

create table public.contadores_expediente (
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  anio          smallint not null,
  ultimo        integer not null default 0,
  primary key (municipio_id, anio)
);

create table public.expedientes (
  id                   uuid primary key default gen_random_uuid(),
  municipio_id         uuid not null references public.municipios(id) on delete cascade,
  numero               text,                  -- se asigna al enviar (borrador → recibido)
  codigo_verificacion  text not null default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  tipo_tramite_id      uuid not null references public.tipos_tramite(id) on delete restrict,
  solicitante_id       uuid not null references public.usuarios(id) on delete restrict,
  departamento_id      uuid references public.departamentos(id) on delete set null,
  predio_id            uuid references public.predios(id) on delete set null,
  estado               text not null default 'borrador' references public.estados_tramite(codigo),
  datos                jsonb not null default '{}'::jsonb,
  asignado_a           uuid references public.usuarios(id) on delete set null,
  monto_total          numeric(12,2) not null default 0 check (monto_total >= 0),
  fecha_envio          timestamptz,
  fecha_limite         date,
  fecha_resolucion     timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (municipio_id, numero)
);

create table public.expediente_eventos (
  id             bigserial primary key,
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  expediente_id  uuid not null references public.expedientes(id) on delete cascade,
  desde_estado   text references public.estados_tramite(codigo),
  hacia_estado   text not null references public.estados_tramite(codigo),
  actor_id       uuid references public.usuarios(id) on delete set null,
  comentario     text,
  created_at     timestamptz not null default now()
);

create table public.documentos (
  id                   uuid primary key default gen_random_uuid(),
  municipio_id         uuid not null references public.municipios(id) on delete cascade,
  expediente_id        uuid references public.expedientes(id) on delete cascade,
  propietario_id       uuid not null references public.usuarios(id) on delete restrict,
  tipo                 text not null,
  nombre_archivo       text not null check (char_length(nombre_archivo) <= 200),
  mime                 text not null check (mime in ('application/pdf', 'image/jpeg', 'image/png')),
  tamano_bytes         integer not null check (tamano_bytes > 0 and tamano_bytes <= 10485760),
  sha256               char(64) not null,
  ruta_almacenamiento  text not null,         -- ruta en bucket privado; nunca URL pública
  estado_revision      text not null default 'pendiente' check (estado_revision in ('pendiente', 'aceptado', 'observado')),
  created_at           timestamptz not null default now()
);

create table public.observaciones (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  expediente_id  uuid not null references public.expedientes(id) on delete cascade,
  autor_id       uuid not null references public.usuarios(id) on delete restrict,
  texto          text not null check (char_length(texto) between 3 and 4000),
  estado         text not null default 'abierta' check (estado in ('abierta', 'subsanada', 'cerrada')),
  respuesta      text check (char_length(respuesta) <= 4000),
  respondida_at  timestamptz,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- IMPUESTOS, PAGOS Y DOCUMENTOS EMITIDOS
-- ---------------------------------------------------------------------
create table public.obligaciones_tributarias (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  predio_id     uuid references public.predios(id) on delete set null,
  usuario_id    uuid references public.usuarios(id) on delete set null,
  concepto      text not null,
  anio          smallint not null,
  monto         numeric(12,2) not null check (monto >= 0),
  vencimiento   date not null,
  estado        text not null default 'pendiente' check (estado in ('pendiente', 'pagada', 'vencida', 'anulada')),
  created_at    timestamptz not null default now()
);

create table public.pagos (
  id              uuid primary key default gen_random_uuid(),
  municipio_id    uuid not null references public.municipios(id) on delete cascade,
  usuario_id      uuid not null references public.usuarios(id) on delete restrict,
  expediente_id   uuid references public.expedientes(id) on delete set null,
  obligacion_id   uuid references public.obligaciones_tributarias(id) on delete set null,
  monto           numeric(12,2) not null check (monto > 0),
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'aprobado', 'fallido', 'reversado')),
  proveedor       text not null default 'simulado' check (proveedor in ('simulado')),  -- ampliar al integrar
  referencia      text not null default upper(substr(md5(gen_random_uuid()::text), 1, 12)),
  conciliado      boolean not null default false,
  pagado_at       timestamptz,
  created_at      timestamptz not null default now(),
  check (expediente_id is not null or obligacion_id is not null)
);

create table public.comprobantes (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  pago_id       uuid not null unique references public.pagos(id) on delete restrict,
  numero        text not null,
  emitido_at    timestamptz not null default now(),
  unique (municipio_id, numero)
);

create table public.certificados (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  expediente_id  uuid references public.expedientes(id) on delete set null,
  tipo           text not null,
  codigo_unico   text not null unique,
  estado         text not null default 'vigente' check (estado in ('vigente', 'anulado')),
  datos          jsonb not null default '{}'::jsonb,
  sha256         char(64),
  emitido_por    uuid references public.usuarios(id) on delete set null,
  emitido_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- PROYECTOS E INVERSIONES
-- ---------------------------------------------------------------------
create table public.proyectos_inversion (
  id                   uuid primary key default gen_random_uuid(),
  municipio_id         uuid not null references public.municipios(id) on delete cascade,
  proponente_id        uuid not null references public.usuarios(id) on delete restrict,
  expediente_id        uuid references public.expedientes(id) on delete set null,
  tipo                 text not null check (tipo in ('inmobiliario', 'turistico', 'agricola', 'industrial', 'comercial', 'vivienda', 'inversion_privada', 'colaboracion_publico_privada')),
  titulo               text not null,
  descripcion          text not null,
  parroquia_id         uuid references public.parroquias(id) on delete set null,
  inversion_estimada   numeric(14,2) check (inversion_estimada >= 0),
  empleos_proyectados  integer check (empleos_proyectados >= 0),
  estado               text not null default 'recibido',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- NOTIFICACIONES, AUDITORÍA, CONTENIDO
-- ---------------------------------------------------------------------
create table public.notificaciones (
  id                uuid primary key default gen_random_uuid(),
  municipio_id      uuid not null references public.municipios(id) on delete cascade,
  usuario_id        uuid not null references public.usuarios(id) on delete cascade,
  expediente_id     uuid references public.expedientes(id) on delete cascade,
  canal             text not null default 'interna' check (canal in ('interna', 'correo', 'whatsapp')),
  tipo              text not null,
  titulo            text not null,
  cuerpo            text not null,
  simulada          boolean not null default true,   -- nunca se envía a personas reales en el prototipo
  leida_at          timestamptz,
  created_at        timestamptz not null default now()
);

create table public.auditoria (
  id            bigserial primary key,
  municipio_id  uuid references public.municipios(id) on delete set null,
  usuario_id    uuid references public.usuarios(id) on delete set null,
  accion        text not null,
  entidad       text not null,
  entidad_id    text,
  detalle       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create table public.base_conocimiento (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  titulo         text not null,
  contenido      text not null,
  fuente         text not null,         -- documento/ordenanza de origen (demostrativo)
  ruta           text,                  -- enlace interno de la plataforma
  etiquetas      text[] not null default '{}',
  validado       boolean not null default false,
  validado_por   uuid references public.usuarios(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.noticias (
  id            uuid primary key default gen_random_uuid(),
  municipio_id  uuid not null references public.municipios(id) on delete cascade,
  slug          text not null,
  titulo        text not null,
  resumen       text not null,
  categoria     text not null default 'Comunicado',
  publicado_at  timestamptz not null default now(),
  unique (municipio_id, slug)
);

create table public.preguntas_frecuentes (
  id             uuid primary key default gen_random_uuid(),
  municipio_id   uuid not null references public.municipios(id) on delete cascade,
  pregunta       text not null,
  respuesta      text not null,
  modulo_codigo  text,
  orden          smallint not null default 0
);

-- ---------------------------------------------------------------------
-- ÍNDICES
-- ---------------------------------------------------------------------
create index on public.parroquias (municipio_id);
create index on public.departamentos (municipio_id);
create index on public.usuarios (municipio_id);
create index on public.usuario_roles (municipio_id, usuario_id);
create index on public.predios (municipio_id, parroquia_id);
create index on public.titularidades (usuario_id);
create index on public.titularidades (predio_id);
create index on public.avaluos (predio_id);
create index on public.tipos_tramite (municipio_id, servicio_id);
create index on public.requisitos (tipo_tramite_id);
create index on public.expedientes (municipio_id, estado);
create index on public.expedientes (solicitante_id);
create index on public.expedientes (asignado_a);
create index on public.expediente_eventos (expediente_id, created_at);
create index on public.documentos (expediente_id);
create index on public.observaciones (expediente_id);
create index on public.obligaciones_tributarias (usuario_id, estado);
create index on public.pagos (usuario_id);
create index on public.pagos (municipio_id, created_at);
create index on public.notificaciones (usuario_id, leida_at);
create index on public.auditoria (municipio_id, created_at);
create index on public.base_conocimiento (municipio_id);

-- updated_at
create trigger t_upd before update on public.municipios          for each row execute function app.set_updated_at();
create trigger t_upd before update on public.configuracion_municipal for each row execute function app.set_updated_at();
create trigger t_upd before update on public.departamentos       for each row execute function app.set_updated_at();
create trigger t_upd before update on public.usuarios            for each row execute function app.set_updated_at();
create trigger t_upd before update on public.perfiles_ciudadanos for each row execute function app.set_updated_at();
create trigger t_upd before update on public.predios             for each row execute function app.set_updated_at();
create trigger t_upd before update on public.tipos_tramite       for each row execute function app.set_updated_at();
create trigger t_upd before update on public.expedientes         for each row execute function app.set_updated_at();
create trigger t_upd before update on public.proyectos_inversion for each row execute function app.set_updated_at();
create trigger t_upd before update on public.base_conocimiento   for each row execute function app.set_updated_at();
