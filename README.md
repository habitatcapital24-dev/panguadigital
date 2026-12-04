# PANGUA DIGITAL

**Tu municipio, estés donde estés.**
Plataforma de gobierno digital municipal. Proponente: HabitatCapital. Piloto: cantón Pangua, Cotopaxi, Ecuador.

> ⚠️ **PROTOTIPO DEMOSTRATIVO.** No es un servicio oficial ni está autorizado por el GAD municipal.
> Todos los datos son ficticios y los documentos generados no tienen validez legal.

## Puesta en marcha (sin instalar base de datos)

Requisitos: Node.js 20+ (probado con 24) y npm.

```bash
npm install
npm run dev          # http://localhost:3100
```

En el primer arranque se crea una base PostgreSQL embebida (PGlite) en `.data/pglite`, se aplican las
migraciones de `supabase/migrations/` y se siembran los datos de demostración. No hace falta Docker ni Supabase.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en el puerto 3100 |
| `npm test` | 123 pruebas Vitest (seguridad RLS, motor de trámites, panel, PDF, notificaciones, IA, cálculos de ordenanzas; Postgres real en memoria) |
| `npm run typecheck` | Verificación de tipos TypeScript |
| `npm run build` | Build de producción |
| `npm run db:reset` | Borra la base local y sus archivos adjuntos (detén antes el servidor); se resiembra al arrancar |

## Cuentas de demostración

Contraseña común: `Demo.Pangua.2026` (definida en `src/server/db/seed-data.ts`).

| Cuenta | Rol | Qué demuestra |
|---|---|---|
| `ciudadana@demo.pangua.test` | Ciudadana | 2 trámites (uno observado), 2 predios, obligaciones |
| `ciudadano2@demo.pangua.test` | Ciudadano | 1 trámite pendiente de pago; no ve nada de la anterior |
| `planificacion@demo.pangua.test` | Planificación y urbanismo | Ve solo expedientes de su departamento; único rol que aprueba permisos de construcción |
| `catastro@` · `registro@` · `finanzas@` · `desarrollo@` | Departamentos | Bandejas por departamento |
| `admin@` · `direccion@` · `atencion@` | Gestión | Ven todos los expedientes del municipio; no resuelven |
| `auditor@demo.pangua.test` | Auditor | Solo lectura + registro de auditoría |
| `tecnologia@demo.pangua.test` | Administrador tecnológico | Sin acceso al contenido de expedientes |
| `ciudadano@demo.valleverde.test` | Otro municipio (ficticio) | Aislamiento multi-tenant |

Consulta pública de estado (sin sesión): `PAN-2026-000001` / `DEMO2026`.

En desarrollo se siembra además un **histórico ficticio** de ~12 meses (40 ciudadanos `ciudadano1NN@demo.pangua.test`,
~320 expedientes, pagos, certificados y encuestas) para que el dashboard tenga datos. El primer arranque tarda ~20 s.
`SEED_HISTORICO=0 npm run dev` (tras `npm run db:reset`) siembra solo los datos mínimos.

## Recorrido de demostración (ciclo completo, ~5 min)

Para presentarlo al GAD, con qué decir en cada paso, valores esperados y preguntas probables: [docs/guion-demostracion.md](docs/guion-demostracion.md) (~20 min).

1. **Ciudadana** (`ciudadana@`): Mi Pangua → trámite `PAN-2026-000002` (observado) → adjunta los planos que faltan ([docs/demo/planos-estructurales-ficticios.pdf](docs/demo/planos-estructurales-ficticios.pdf)) y envía la subsanación.
2. **Planificación** (`planificacion@`): Bandeja → `PAN-2026-000002` → revisa documentos → *Solicitar pago*.
3. **Ciudadana**: paga (simulado) → comprobante con QR.
4. **Planificación**: *Aprobar* (solo aparece con el pago registrado) → *Emitir documento y archivar*.
5. **Ciudadana**: descarga el permiso PDF y califica la atención. **Cualquiera**: `/verificar/<código>` o escanea el QR.
6. **Administración** (`admin@`): Dashboard ejecutivo → la recaudación de hoy y los trámites reflejan lo anterior.

## Arquitectura

```mermaid
flowchart LR
  U[Ciudadano / Funcionario<br/>navegador móvil o escritorio] -->|HTTPS| MW[Middleware edge<br/>verifica JWT]
  MW --> APP[Next.js 15 App Router<br/>Server Components + Server Actions]
  APP -->|withSession: SET ROLE authenticated<br/>+ request.jwt.claims| PG[(PostgreSQL<br/>RLS por usuario y municipio)]
  APP --> IA[PANGUA IA<br/>RAG sobre base_conocimiento]
  IA --> PG
  APP --> AD[Adaptadores simulados<br/>pagos · notificaciones · firma · registro]
  PG -.local.-> PGL[PGlite embebido]
  PG -.producción.-> SB[Supabase Postgres]
```

- **Una sola fuente de verdad de seguridad:** las políticas RLS (`supabase/migrations/0002_seguridad_rls.sql`) deciden qué
  filas ve cada persona. La aplicación nunca consulta datos de usuarios como superusuario.
- **Multi-tenant:** cada tabla de negocio lleva `municipio_id`; el municipio del usuario se resuelve desde la base, no
  desde el token. Agregar un municipio = configuración (ver seed de "Valle Verde").
- **Motor de estados:** `app.cambiar_estado()` valida la regla de transición configurada, el permiso del rol, el
  conflicto de interés y la motivación obligatoria; registra evento, auditoría y notificación.
- Decisiones detalladas en [DECISIONS.md](DECISIONS.md); fases en [ROADMAP.md](ROADMAP.md); avance en [PROGRESS.md](PROGRESS.md).

## Estructura

```
supabase/migrations/   SQL compatible con Supabase (esquema, funciones, RLS)
db/local/              Shim de Supabase Auth solo para PGlite local
src/app/               Rutas (público, /mi-pangua/*, /admin, /api/asistente, /api/documentos)
src/components/        UI (sistema de diseño en components/ui)
src/lib/               Permisos, validación (Zod), formato
src/server/            Acceso a datos, sesión, tenant, asistente IA, seed, adaptadores (almacenamiento, pagos)
tests/                 Vitest: permisos, validación y RLS
```

## Variables de entorno

Ver [.env.example](.env.example). En desarrollo todo funciona sin variables. En producción `AUTH_SECRET` es obligatorio.

## Despliegue

No se ha desplegado públicamente. La guía para Supabase + Vercel se documentará en la Fase 5 y requiere autorización expresa.

## Integraciones (todas simuladas o desactivadas por defecto)

| Integración | Por defecto | Para activarla |
|---|---|---|
| PANGUA IA | Respuestas extractivas citando la base de conocimiento validada | `AI_PROVIDER=anthropic` + credenciales de Anthropic (genera costos). Solo se envían fragmentos públicos. |
| Correo / WhatsApp | Simuladores: validan el destino y registran "entregado (simulado)" | Requiere proveedor autorizado y convenio; no hay adaptador real en el prototipo |
| Recordatorios | Botón en *Panel → Notificaciones* | `CRON_SECRET` + `POST /api/cron/recordatorios` con `Authorization: Bearer …` |
| Pagos | Simulador (sin dinero real) | Requiere entidad financiera autorizada |
| Registro de la Propiedad | Simulador con datos ficticios | Depende del mecanismo que autorice el Registro |
| Firma electrónica | Documentos declarados "no firmados" | Proveedor acreditado de firma |

## Documentación

| Documento | Contenido |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Diagramas de componentes, secuencia, estados y modelo de datos |
| [docs/guion-demostracion.md](docs/guion-demostracion.md) | Guion para presentar el prototipo al GAD (~20 min) |
| [docs/manual-usuario.md](docs/manual-usuario.md) | Manual para la ciudadanía |
| [docs/manual-administrativo.md](docs/manual-administrativo.md) | Manual para funcionarios (roles, bandeja, configuración) |
| [docs/despliegue.md](docs/despliegue.md) | Instalación, despliegue demostrativo (Docker) y camino a producción |
| [docs/seguridad.md](docs/seguridad.md) | Revisión de seguridad, controles y riesgos aceptados |
| [docs/accesibilidad.md](docs/accesibilidad.md) | Auditoría de accesibilidad (WCAG 2.2 AA) |
| [docs/costos.md](docs/costos.md) | Estimación de costos operativos |
| [docs/limitaciones.md](docs/limitaciones.md) | Registro de limitaciones conocidas |
| [docs/hoja-de-ruta-produccion.md](docs/hoja-de-ruta-produccion.md) | Pasos hacia producción |
| [DECISIONS.md](DECISIONS.md) · [PROGRESS.md](PROGRESS.md) · [ROADMAP.md](ROADMAP.md) | Decisiones técnicas, avance y fases |
