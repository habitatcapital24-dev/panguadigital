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

## ADR-010 · Integridad de expedientes con triggers en la base (Fase 2)
**Contexto.** RLS decide *qué filas* puede tocar un usuario, pero no *qué valores* escribe en ellas.
**Decisión.** Triggers `security definer` que solo actúan cuando escribe el rol `authenticated`:
`monto_total`, `departamento_id`, `codigo_verificacion` y fechas los calcula la plataforma; un predio
solo puede asociarse si el usuario tiene titularidad vigente; un documento solo se vincula a requisitos
de su propio trámite y siempre nace `pendiente`. Envío, subsanación y pagos son funciones de BD.
**Consecuencia.** Aunque alguien llame a la base directamente (p. ej. con la API de Supabase), no puede
falsificar montos, apropiarse de predios ajenos ni saltarse requisitos.

## ADR-011 · Documentos privados y enlaces temporales
**Decisión.** Archivos fuera de `/public` (`.data/archivos`, interfaz `Almacenamiento` lista para
Supabase Storage). Tipo validado por firma binaria (no por extensión), 10 MB máx., nombre saneado,
SHA-256 registrado. Descarga solo por `/api/documentos/[id]` con tres controles: sesión, firma HMAC
ligada a documento + usuario + expiración de 5 min, y RLS. Cada descarga se audita.

## ADR-012 · Pagos simulados dentro de la base
**Decisión.** `app.pagar_expediente_simulado` / `app.pagar_obligacion_simulada` registran pago aprobado,
comprobante correlativo (`CMP-AAAA-NNNNNN`), evento, auditoría y notificación en una sola transacción.
El adaptador `ProveedorPagos` (TS) es el punto de reemplazo por un proveedor real (checkout + webhook
firmado + conciliación). La interfaz nunca pide datos de tarjeta ni cuenta.

## ADR-013 · Revalidación de sesión contra la base
**Decisión.** Además de verificar el JWT, cada request comprueba que la cuenta siga `activa` y toma los
roles actuales desde la BD. Suspender una cuenta o retirar un rol surte efecto inmediato.
**Contexto.** Detectado en pruebas: tras reiniciar la base, un token antiguo seguía "abriendo" sesión.

## ADR-014 · Competencia del funcionario verificada en la base (Fase 3)
**Decisión.** `app.puede_gestionar(expediente)` (mismo municipio + asignado, o `ver_todos`, o
`ver_departamento` del propio departamento) se exige en `cambiar_estado`, toma, revisión documental,
observaciones y emisión. Tener el permiso genérico (p. ej. `expedientes.revisar`) ya no basta para
actuar sobre expedientes de otro departamento. Se mantiene la prohibición de resolver trámites propios.

## ADR-015 · Documentos PDF con pdf-lib, QR vectorial y sin firma simulada
**Decisión.** `pdf-lib` (JS puro, sin binarios) y QR dibujado como vectores con `qrcode`. El PDF se
genera bajo demanda desde una instantánea inmutable (`certificados.datos` + huella SHA-256). Todos
llevan la leyenda DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL, marca de agua y la declaración expresa
de que NO están firmados. `ProveedorFirma` es el punto de integración futura (PAdES con proveedor
acreditado). La verificación pública no expone datos personales.

## ADR-016 · Indicadores agregados mediante función `security definer`
**Contexto.** Con RLS, Finanzas o la Dirección verían conteos parciales.
**Decisión.** `app.indicadores()` calcula agregados de todo el municipio solo si el usuario tiene
`reportes.ver`, y devuelve exclusivamente cifras agregadas (sin identificadores ni datos personales).
Las exportaciones de detalle (CSV) sí pasan por RLS.

## ADR-017 · Histórico ficticio determinístico para la demostración
**Decisión.** `seed-historico.ts` genera ~12 meses de actividad (40 ciudadanos, ~320 expedientes,
pagos, certificados y encuestas) con un PRNG de semilla fija y fechas relativas a la siembra. Solo en
desarrollo (`SEED_HISTORICO=0` lo desactiva); las pruebas usan la base mínima para tener conteos exactos.

## ADR-018 · Reglas descubiertas en la verificación de la Fase 3
1. **Pago antes de aprobar** (migración 0005): trigger que impide aprobar un trámite con valor sin pago aprobado.
2. **Visibilidad de pagos para quien tramita** (migración 0006): el funcionario ve los pagos de los
   expedientes que ya puede ver; no ve pagos de impuestos ni de otros trámites.
Se agregaron como migraciones nuevas (no editando las aplicadas), como ocurriría en producción.

## ADR-019 · Notificaciones salientes: cola en BD + despachador + adaptadores simulados (Fase 4)
**Decisión.** Cada notificación interna encola mensajes (`mensajes_salientes`) según las preferencias del
ciudadano: correo activo por defecto; WhatsApp solo con consentimiento explícito, teléfono y tipos de
aviso importantes. Un despachador de back-office procesa la cola con `CanalSaliente`; en el prototipo solo
existen `SimuladorCorreo` y `SimuladorWhatsApp`, que validan el destino y registran el resultado sin enviar
nada. Recordatorios con `app.generar_recordatorios()` (sin privilegios para usuarios), deduplicados 7 días,
ejecutables por `/api/cron/*` (deshabilitado sin `CRON_SECRET`) o manualmente desde el panel.

## ADR-020 · PANGUA IA multi-proveedor con recuperación obligatoria
**Decisión.** La recuperación (RAG léxico sobre `base_conocimiento` validada) ocurre siempre en el servidor;
un `ProveedorIA` solo redacta a partir de esos fragmentos. Primera implementación: `ProveedorAnthropic`
(SDK oficial `@anthropic-ai/sdk`, `claude-opus-5-5`, esfuerzo `medium` configurable, salida estructurada
validada con Zod y `fallbacks: "default"` ante rechazos por política). Se activa con `AI_PROVIDER=anthropic`.
**Garantías en código:** solo se envían fragmentos públicos (nunca datos personales: "mis trámites" se resuelve
localmente con RLS); las fuentes citadas se validan contra las entregadas; documentos y pregunta van
delimitados y se neutralizan etiquetas inyectadas; ante error, rechazo o salida inválida se usa la respuesta
extractiva. **No verificado contra la API real** (sin credenciales; las llamadas generan costo).

## ADR-021 · Registro de la Propiedad: interfaz sin asumir API oficial
**Decisión.** `RegistroPropiedad` define la consulta de gravámenes e historial de dominio; `RegistroSimulado`
devuelve datos ficticios reproducibles por clave, marcados como simulados. Se muestra al rol con
`registro.ver` en trámites registrales. La integración real dependerá del mecanismo que autorice el Registro.

## ADR-022 · Zod 3.25
**Decisión.** `@anthropic-ai/sdk` requiere `zod >= 3.25`. Se actualizó de 3.23.8 a 3.25.x (misma API v3); el
esquema que consume el helper del SDK usa la subruta `zod/v4` incluida en ese paquete.

## ADR-023 · Pruebas E2E contra el build de producción (Fase 5)
**Decisión.** Playwright compila y levanta `next start` en el puerto 3200 con base y archivos de prueba nuevos
(`scripts/e2e-servidor.mjs`, `NEXT_DIST_DIR=.next-e2e`), sin tocar el servidor de desarrollo. Así se prueban
también las cabeceras de producción (CSP) y el comportamiento real del build. Un actor por contexto de navegador.

## ADR-024 · CSP y HSTS solo en producción
**Decisión.** CSP restrictiva (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, teselas de
OSM como única imagen externa) con `'unsafe-inline'` en scripts por los scripts de arranque de Next.js; un CSP
con nonce por petición queda en la hoja de ruta. En desarrollo no se envía (el servidor de desarrollo usa eval).

## ADR-025 · Revocación de sesión al cerrar sesión
**Decisión.** `usuarios.sesiones_validas_desde` se fija al cerrar sesión; los tokens emitidos antes (claim `ems`
en milisegundos) se rechazan en cada petición. Equivale a "cerrar sesión en todos los dispositivos".
**Contexto.** La primera versión comparaba `iat` (segundos) y la prueba E2E mostró que un token emitido en el
mismo segundo seguía valiendo.

## ADR-026 · Normativa pública de Pangua como referencia y tasas por fórmula
**Decisión.**
- Requisitos, tasas y vigencias de 8 trámites (6 ajustados y 2 nuevos) del municipio Pangua salen de 3 ordenanzas públicas del GAD (tasas N.º 11, construcciones N.º 26 y fraccionamientos, 2024–2025).
- Cada tasa es `monto fijo + valor_unitario × campo numérico`, con zona opcional (urbana/rural). El servidor calcula el valor con `app.calcular_monto_tramite()` y lo recalcula mientras el expediente es borrador.
- Los porcentajes del SBU se convierten con un SBU de referencia configurable (USD 482, 2026).
- Los ajustes viven en `normativa-pangua.ts` y solo se aplican a Pangua; el tenant ficticio conserva el catálogo genérico.

**Contexto.**
- Las ordenanzas cobran en % del SBU, por m² o por lote, y distinguen predio urbano y rural; un monto fijo no podía representarlo.
- Son documentos públicos: usarlos como referencia no incorpora datos personales ni bases municipales.

**Consecuencias.**
- Las pantallas muestran la fórmula, la base legal y el aviso de que no es una liquidación oficial.
- Las ambigüedades entre ordenanzas quedan documentadas en `docs/normativa-pangua.md` para que el GAD las confirme.

## ADR-027 · Tablas por tramos en código puro y desglose de obligaciones
**Decisión.**
- Se incorporan las ordenanzas del predial urbano y rural (N.º 31 y 30, bienio 2026–2027), la tasa de seguridad ciudadana (N.º 20), los aranceles del Registro de la Propiedad (N.º 152) y el pliego de agua potable (N.º 13). El cálculo con tablas por tramos vive en `src/lib/calculos-pangua.ts`, en funciones puras sin acceso a datos.
- La carta de pago predial 2026 de Pangua se calcula en la siembra y se guarda con su desglose (`obligaciones_tributarias.detalle` y `base_legal`, migración 0010). El monto a pagar sigue siendo la columna `monto`.
- La tasa de seguridad de la patente (1 por mil del patrimonio) usa el modelo de tasas por fórmula del ADR-026.
- Una calculadora pública (`/normativa/calculadora`, solo Pangua) expone los cálculos con formularios GET.

**Contexto.**
- Las tablas por tramos (alícuota rural, aranceles registrales, rangos de agua) no encajan en `monto + valor_unitario × campo`. Llevarlas a SQL exigiría tablas de tramos y más superficie de pruebas para un prototipo.
- El predial se liquida una vez al año, no en cada solicitud: basta con calcularlo al emitir la obligación.

**Consecuencias.**
- El desglose es informativo. Los descuentos por pronto pago, los recargos, el interés de mora y las exenciones personales no se aplican al pago simulado.
- Si el GAD confirma otra lectura de una tabla (por ejemplo, la columna «fracción excedente» del predial rural), basta con cambiar una función y sus pruebas.

## ADR-028 · Expedientes de ejemplo completos y concepto de pago para Finanzas
**Decisión.**
- Los expedientes sembrados llevan un PDF ficticio por cada documento obligatorio, guardado en el almacenamiento privado como cualquier adjunto. Al observado (`PAN-2026-000002`) le falta solo el requisito que pide la observación (los planos), que se sube en vivo durante la demostración.
- Sus fechas son coherentes: creación, envío, observación y avisos coinciden con los eventos del historial.
- `app.concepto_pago(pago)` (migración 0011, *security definer*) devuelve a quien tiene `finanzas.ver` el nombre del trámite y el número de expediente (o el concepto de la obligación), sin abrir el expediente ni los datos de la persona. Sin ese permiso, Recaudación muestra el contribuyente como «Reservado».
- `npm run db:reset` borra también `.data/archivos`, que sin la base quedaba huérfano.

**Contexto.**
- Al ensayar el guion de demostración, el expediente observado mostraba 13 requisitos «Sin archivo» aunque un envío real exige todos (`app.enviar_expediente`). Además decía «Enviado 28 nov» con el evento «recibido» del 1 dic.
- En Recaudación, la RLS ocultaba a Finanzas los expedientes de otros departamentos, y el concepto de los pagos de trámites salía vacío.

**Consecuencias.**
- Las bases en memoria de las pruebas crean las filas de los adjuntos sin escribir archivos; solo una base en disco los guarda.
- Los ~320 expedientes del histórico ficticio siguen sin adjuntos: sirven al dashboard, no al recorrido.
