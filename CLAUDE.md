# CLAUDE.md — Instrucciones permanentes de PANGUA DIGITAL

> **Tu municipio, estés donde estés.** Plataforma de gobierno digital municipal.
> Proponente: HabitatCapital. Piloto: cantón Pangua, Cotopaxi, Ecuador.
> Estado: **PROTOTIPO DEMOSTRATIVO** — sin validez legal, sin datos reales.

## Reglas no negociables

1. **Nada real.** Solo datos ficticios. Nunca credenciales institucionales, bases de datos
   municipales ni información personal real. Cédulas de prueba = números ficticios que
   solo pasan el dígito verificador.
2. **No es un servicio oficial.** No usar escudos ni logotipos oficiales. Todo documento
   generado muestra `DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL`. No simular firmas oficiales.
3. **Sin dinero real, sin mensajes reales.** Pagos y notificaciones pasan por simuladores
   (`src/server/adapters/*`). No contratar servicios pagados ni desplegar públicamente
   sin autorización expresa del usuario.
4. **No afirmar cumplimiento legal** (LOPDP Ecuador, etc.) sin evaluación especializada.
5. **No inventar resultados de pruebas** ni marcar como terminado lo que no lo está.
   Registrar avances reales en `PROGRESS.md`; decisiones en `DECISIONS.md`.
6. **Conservar trabajo existente.** La carpeta padre (`../`) es otro proyecto
   (embudo comercial Hábitat Capital): no modificarlo.

## Idioma y localización

- Interfaz, documentación y mensajes en **español**. Código: identificadores de dominio
  en español (tablas, estados), utilidades técnicas pueden ir en inglés.
- Moneda USD (`Intl.NumberFormat('es-EC', { currency: 'USD' })`).
- Zona horaria `America/Guayaquil` (ver `src/lib/format.ts`).

## Arquitectura (resumen — detalle en DECISIONS.md)

- **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind 3.4**, componentes estilo
  shadcn/ui escritos en `src/components/ui`.
- **PostgreSQL** como única fuente de verdad. Migraciones en `supabase/migrations/*.sql`,
  compatibles con Supabase. En local se ejecutan sobre **PGlite** (Postgres embebido,
  WASM) con un *shim* del esquema `auth` (`db/local/0000_auth_shim.sql`), de modo que las
  **políticas RLS se ejecutan de verdad** también en desarrollo y en pruebas.
- **Multi-tenant**: toda tabla de negocio lleva `municipio_id`; RLS aísla por municipio
  y por usuario. Nunca confiar solo en filtros de la aplicación.
- **Acceso a datos**: siempre a través de `withSession()` (`src/server/db/session.ts`),
  que fija `role authenticated` + `request.jwt.claims` dentro de una transacción, igual
  que Supabase. El acceso como superusuario (`systemDb`) se reserva para migraciones,
  seed, login y procesos internos explícitamente auditados.
- **Permisos**: matriz rol→permiso en BD (`roles`, `permisos`, `rol_permisos`) y espejo
  tipado en `src/lib/auth/permissions.ts`. Las políticas RLS usan `app.tiene_permiso()`.
- **Adaptadores** (`src/server/adapters`): pagos, notificaciones, firma electrónica,
  IA y registro de la propiedad tienen interfaz + implementación simulada.

## Convenciones

- Validación con **Zod** compartida cliente/servidor (`src/lib/validation`).
- Formularios con **React Hook Form** + `zodResolver`; mutaciones por *Server Actions*
  (protección CSRF por verificación de origen integrada en Next).
- SQL **siempre parametrizado** (`$1, $2`). Prohibido concatenar entradas en SQL.
- Toda transición de estado de un expediente se registra en `expediente_eventos` y
  toda acción sensible en `auditoria`.
- Accesibilidad WCAG 2.2 AA: contraste, foco visible, `aria-*`, objetivos táctiles ≥ 44px,
  navegación por teclado. Mobile-first, sin fuentes web (pila del sistema).

## Comandos

```bash
npm run dev        # http://localhost:3100 (crea .data/pglite y siembra datos demo)
npm test           # Vitest (incluye pruebas RLS sobre PGlite en memoria)
npm run test:e2e   # Playwright contra el build de producción (puerto 3200; requiere npx playwright install chromium)
npm run typecheck
npm run db:reset   # borra .data/pglite; se recrea y resiembra (con histórico ficticio; SEED_HISTORICO=0 lo omite)
```

## Usuarios de demostración

Definidos en `src/server/db/seed.ts` (contraseña común documentada allí y en README).
Ciudadanos: `ciudadana@demo.pangua.test`, `ciudadano2@demo.pangua.test`.
Funcionarios: uno por rol (`catastro@`, `planificacion@`, `finanzas@`, `auditor@`, …).

## Flujo de trabajo por fase

Al cerrar cada fase: ejecutar `npm test` y `npm run typecheck`, verificar en navegador,
actualizar `PROGRESS.md` (hecho / pendiente / limitaciones) y `ROADMAP.md`.
