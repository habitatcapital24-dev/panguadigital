# Revisión de seguridad (Fase 5)

> Revisión interna del prototipo, tomando como referencia OWASP ASVS nivel 1. **No sustituye** una prueba
> de penetración externa ni una evaluación de cumplimiento de la LOPDP.

## 1. Controles implementados

| Área | Control | Dónde | Evidencia |
|---|---|---|---|
| Autorización | RLS en todas las tablas, privilegios *deny by default*, permisos por columna | `0002`, `0003`, `0004` | Vitest `rls`, `motor-tramites`, `panel-municipal` |
| Autorización | Competencia del funcionario (`app.puede_gestionar`) y separación de funciones | `0004` | Vitest + E2E |
| Multi-tenant | Municipio resuelto desde la base, no desde el token | `app.municipio_actual()` | Vitest (claims falsificados) |
| Integridad | Triggers: montos, departamento, códigos, predios ajenos, requisitos; pago antes de aprobar | `0003`, `0005` | Vitest |
| Autenticación | bcrypt; JWT HS256 en cookie `httpOnly`/`SameSite=Lax`/`Secure` (prod); 8 h | `session-token.ts` | — |
| Sesión | Revalidación por petición (cuenta activa, roles actuales) y **revocación al cerrar sesión** | `current.ts`, `0008` | E2E "cookie copiada" |
| Fuerza bruta | Límite por IP y por cuenta; mensaje genérico; hash señuelo contra enumeración | `auth/actions.ts` | E2E |
| CSRF | Server Actions con verificación de origen de Next.js; cookies `SameSite=Lax` | — | — |
| Inyección SQL | Consultas parametrizadas; interpolaciones solo de marcadores, constantes o números acotados | revisión de `src/server` | revisión manual |
| XSS | React escapa por defecto; sin `dangerouslySetInnerHTML`; popups de mapa con `textContent`; CSP en producción | — | E2E cabeceras |
| Archivos | Tipo por firma binaria, 10 MB, nombre saneado, SHA-256, carpeta privada, sin sobrescritura, anti path-traversal | `archivo.ts`, `almacenamiento.ts` | Vitest |
| Descargas | Sesión + enlace HMAC ligado a usuario y documento (5 min) + RLS; auditadas | `/api/documentos/[id]` | E2E (403/401) |
| Exportaciones | CSV con neutralización de fórmulas; permisos `reportes.exportar` / `auditoria.ver` | `respuesta.ts` | Vitest |
| Cabeceras | CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP; sin `X-Powered-By` | `next.config.mjs` | E2E |
| Redirecciones | Solo rutas internas en `siguiente` | `destinoSeguro()` | — |
| Auditoría | Append-only (sin update/delete para ningún rol); cambios de configuración con valor anterior | `0002`, `0004` | Vitest |
| Privacidad | Cédula enmascarada; verificación pública y consulta de estado sin datos personales; IA solo con fragmentos públicos | varios | Vitest + E2E |
| Secretos | `.env` fuera del repositorio; `AUTH_SECRET` obligatorio en producción; cron deshabilitado sin `CRON_SECRET` | — | `curl` 401 |

## 2. Hallazgos de esta revisión y su resolución

| # | Hallazgo | Severidad | Resolución |
|---|---|---|---|
| 1 | Cerrar sesión solo borraba la cookie; un token copiado seguía válido hasta expirar | Media | Revocación en servidor (`sesiones_validas_desde`, migración 0008). La prueba E2E detectó que un token emitido en el mismo segundo del cierre seguía valiendo (`iat` tiene resolución de 1 s): se agregó el claim `ems` en milisegundos |
| 2 | Next.js 15.5.25 con avisos críticos (DoS en Server Actions, entre otros) | Alta | Actualizado a 15.5.29 |
| 3 | Paginación de auditoría con valores extremos (`1e400`) producía error 500 | Baja | Página acotada a 1–1000 |
| 4 | Sin CSP ni HSTS | Media | Agregados en producción |
| 5 | `zod` 3.x (agotamiento de memoria con arreglos restringidos grandes) | Alta (genérica) | **Aceptado**: no se validan arreglos de usuarios; migración a zod 4 en la hoja de ruta |
| 6 | `postcss` dentro de Next.js 15 | Alta (genérica) | **Aceptado**: solo procesa CSS propio en compilación; se cierra con Next.js 16 |

Hallazgos de fases anteriores (ya corregidos): sesión aparente con cuenta eliminada, funcionario de otro
departamento con permiso genérico podía mover expedientes, aprobación sin pago, pagos invisibles para quien aprueba.

## 3. Resultados de pruebas (2026-12-02)
- Vitest: **104/104** (RLS, aislamiento multi-tenant, motor de estados, integridad, pagos, notificaciones, IA).
- Playwright contra el build de producción: **25/25**, con 8 escenarios de seguridad: áreas privadas sin sesión,
  ciudadano en el panel, expediente y descarga ajenos (404/403/401), cookie copiada tras cerrar sesión, cabeceras,
  bloqueo por intentos, consulta pública sin datos personales, validación de cédula y CSP sin errores de consola.
- `npm audit --omit=dev`: quedan 3 avisos aceptados (hallazgos 5 y 6).

## 4. Riesgos abiertos (ver hoja de ruta)
- Sin MFA; sin antivirus de archivos; limitador en memoria; CSP con `'unsafe-inline'` en scripts.
- Sin prueba de penetración externa ni pruebas de carga.
- Dependencia de un único proceso con base embebida (disponibilidad).

## 5. Protección de datos (consideraciones, no declaración de cumplimiento)
- Minimización: el portal público y la verificación no exponen datos personales.
- Finalidad y acceso: cada rol accede solo a lo necesario; todo acceso a documentos queda auditado.
- Transparencia: aviso de privacidad (borrador), historial de actividad visible para el titular.
- Pendiente para un despliegue real: base legal del tratamiento con el GAD, delegado de protección de datos,
  plazos de conservación, procedimiento de derechos ARCO+ y evaluación de impacto.
