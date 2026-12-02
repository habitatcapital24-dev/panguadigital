# Instalación y despliegue

> **Nada de lo descrito aquí se ha desplegado públicamente.** Publicar el prototipo, contratar servicios o
> conectar sistemas oficiales requiere autorización expresa de HabitatCapital y, en su caso, del GAD.

## 1. Instalación local (desarrollo)

Requisitos: Node.js 20 o superior (probado con 24) y npm. No hace falta base de datos ni Docker.

```bash
npm install
npm run dev                      # http://localhost:3100
```

El primer arranque crea `.data/pglite`, aplica las migraciones y siembra los datos demo más ~12 meses de
histórico ficticio (≈20 s). Cuentas de prueba en el [README](../README.md).

| Comando | Uso |
|---|---|
| `npm test` | Pruebas unitarias, de integración y RLS (Vitest) |
| `npm run test:e2e` | Pruebas de extremo a extremo y accesibilidad (Playwright; compila y levanta producción en el puerto 3200). Requiere `npx playwright install chromium` la primera vez |
| `npm run test:todo` | Tipos + Vitest + Playwright |
| `npm run db:reset` | Borra la base local (detén antes el servidor) |
| `NEXT_DIST_DIR=.next-build npx next build` | Compilar sin interferir con `npm run dev` |

## 2. Despliegue demostrativo (un contenedor)

Adecuado para una demo controlada con usuarios ficticios: un proceso, PGlite y documentos en un volumen.

```bash
docker build -t pangua-digital .
docker run -d --name pangua -p 3100:3100 \
  -e AUTH_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")" \
  -e NEXT_PUBLIC_SITE_URL="https://demo.ejemplo.ec" \
  -e CRON_SECRET="<cadena-larga-aleatoria>" \
  -v pangua-datos:/app/.data pangua-digital
```

- Poner delante un proxy con HTTPS (Caddy, Nginx o el del proveedor). HSTS y CSP ya se envían en producción.
- **Un solo proceso/réplica**: PGlite no admite varios procesos sobre la misma carpeta.
- Recordatorios: programar `POST /api/cron/recordatorios` con `Authorization: Bearer $CRON_SECRET` (p. ej. cada hora).
- Respaldos: copiar el volumen `/app/.data` (base + documentos) con el contenedor detenido o con instantáneas del disco.
- **Estado:** el `Dockerfile` está escrito pero **no se ha construido en este equipo** (Docker no está instalado).

Plataformas tipo Vercel (sistema de archivos efímero, múltiples instancias) **no** sirven para esta modalidad.

## 3. Camino a producción (Supabase + Vercel u hosting equivalente)

Las migraciones son compatibles con PostgreSQL/Supabase, pero el código actual tiene tres piezas propias del
prototipo que deben reemplazarse antes de un despliegue real:

| Pieza del prototipo | Reemplazo de producción |
|---|---|
| PGlite embebido (`src/server/db/client.ts`) | Adaptador `pg` (pool) contra Supabase; misma API `query/transaction` |
| Autenticación propia sobre `auth.users` (shim) | Supabase Auth (registro, contraseñas, MFA, recuperación); los claims ya tienen la forma de Supabase |
| Almacenamiento en carpeta local | Supabase Storage con bucket privado y URLs firmadas |
| Limitador de intentos en memoria | Almacén compartido (Redis/Upstash o tabla Postgres) |

Pasos (una vez hechos esos cambios):
1. Crear proyecto Supabase (región cercana, p. ej. São Paulo), aplicar `supabase/migrations/*` **sin** `db/local`.
2. Configurar variables: `DATABASE_URL`, claves de Supabase, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL`, `CRON_SECRET`.
3. Desplegar Next.js (Vercel u otro), con cron para `/api/cron/recordatorios`.
4. Activar copias de seguridad diarias + PITR de la base y política de retención de documentos.
5. Pruebas: `npm run test:todo` contra el entorno de staging; prueba de penetración externa antes de abrir al público.

Detalle completo en [hoja-de-ruta-produccion.md](hoja-de-ruta-produccion.md).
