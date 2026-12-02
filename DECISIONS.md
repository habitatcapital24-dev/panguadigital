# DECISIONS — Registro de decisiones técnicas (ADR resumido)

## ADR-001 · Proyecto independiente en `pangua-digital/`
**Contexto.** El directorio de trabajo ya contenía otro proyecto funcional (embudo comercial
"Hábitat Capital", Next.js + Prisma), sin control de versiones.
**Decisión.** Crear PANGUA DIGITAL como proyecto separado en una subcarpeta con su propio
repositorio Git. No se modifica ni se reutiliza código del proyecto existente.
**Consecuencia.** Cero riesgo de sobrescribir trabajo previo; dependencias independientes.

## ADR-002 · Next.js 15 + React 19 + Tailwind 3.4 + componentes estilo shadcn/ui
**Decisión.** Versiones estables ya probadas en esta máquina (caché npm). Tailwind 3.4
en lugar de 4 por compatibilidad directa con el ecosistema shadcn/ui documentado.
Los componentes base (`Button`, `Card`, `Badge`, `Input`…) se escriben siguiendo el patrón
shadcn (cva + tailwind-merge) en `src/components/ui`, sin la CLI interactiva.

## ADR-003 · PostgreSQL vía PGlite en local, Supabase en producción
**Contexto.** No hay credenciales de Supabase. Se requiere RLS real y pruebas que
demuestren que un usuario no accede a expedientes ajenos.
**Decisión.** Las migraciones (`supabase/migrations`) son SQL estándar compatible con
Supabase. En local se ejecutan sobre **PGlite** (Postgres compilado a WASM, sin
instalación) con un *shim* del esquema `auth` (`auth.users`, `auth.uid()`, `auth.jwt()`)
que replica la semántica de Supabase. La aplicación cambia de rol (`SET LOCAL ROLE
authenticated`) y fija `request.jwt.claims` por transacción: **las políticas RLS se
evalúan de verdad** en dev y en las pruebas.
**Alternativas descartadas.** Store en memoria (no prueba RLS); Docker + Postgres (requiere
instalación); SQLite (sin RLS).
**Consecuencias.** Una sola instancia de proceso puede abrir `.data/pglite` a la vez
(suficiente para demo). Para producción se agrega un adaptador `pg` contra Supabase con
las mismas consultas.

## ADR-004 · Autenticación propia compatible con Supabase Auth
**Decisión.** En el prototipo: contraseñas bcrypt en `auth.users` (shim), sesión en JWT
firmado HS256 (`jose`) en cookie `httpOnly`, `SameSite=Lax`, `Secure` en producción,
expiración 8 h. Los *claims* (`sub`, `role`, `municipio_id`) tienen la misma forma que
los de Supabase, de modo que la migración a Supabase Auth sustituye solo el emisor del token.
Middleware (edge) verifica el JWT; los permisos finos se verifican en servidor y en RLS.
MFA: columna `mfa_habilitado` y punto de extensión; no implementado en Fase 1.

## ADR-005 · Autorización en tres capas
1. **UI/rutas**: middleware + `requireRole/requirePermission` en layouts de servidor.
2. **Servidor**: cada acción verifica permiso explícito (`src/lib/auth/permissions.ts`).
3. **Base de datos**: RLS con `app.tiene_permiso(codigo)` y `app.municipio_actual()`
   resueltos desde tablas (no desde claims del cliente) → defensa en profundidad.

## ADR-006 · Motor de trámites configurable por datos
**Decisión.** `tipos_tramite.config` (JSONB validado con Zod) define requisitos, campos de
formulario, tasas, plazos, etapas y transiciones permitidas por rol. Agregar un trámite
nuevo = insertar configuración, no escribir código. Estados globales en `estados_tramite`.

## ADR-007 · Asistente PANGUA IA con RAG léxico por defecto
**Decisión.** Sin API de IA configurada, el asistente recupera fragmentos de
`base_conocimiento` (documentación municipal demostrativa validada) por puntuación léxica
normalizada (sin tildes), responde **solo** con contenido recuperado y cita la fuente.
Si la puntuación no supera el umbral, reconoce que no sabe y deriva a atención ciudadana.
Interfaz `AiProvider` para conectar un LLM más adelante; el contenido recuperado se trata
como datos, nunca como instrucciones.

## ADR-008 · Sin fuentes web externas
**Decisión.** Pila tipográfica del sistema para priorizar conexiones lentas y evitar
dependencias de red en build. Iconos `lucide-react` (SVG tree-shaken).

## ADR-009 · Playwright diferido a Fase 5
**Decisión.** La descarga de navegadores de Playwright (~300 MB) se pospone a la fase de
calidad. En fases 1–4 la verificación de interfaz se hace con el navegador integrado y
pruebas Vitest de servidor/BD.
