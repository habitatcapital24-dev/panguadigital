# PROGRESS — Registro de avances

## 2026-12-01 · Fase 1: Fundamentos — COMPLETADA

### Implementado y verificado
| Área | Detalle | Verificación |
|---|---|---|
| Repositorio | `pangua-digital/` con Git propio (sin commits aún), separado del proyecto existente | — |
| Base de datos | 37 tablas normalizadas multi-tenant, índices, restricciones, `updated_at`; 2 migraciones SQL | Migran en PGlite (tests y dev) |
| Seguridad BD | RLS en todas las tablas, privilegios *deny by default*, permisos por columna, auditoría append-only | 21 pruebas RLS ✅ |
| Motor de estados | `app.cambiar_estado()` con reglas por trámite, permiso, conflicto de interés, motivación, numeración `PAN-AAAA-NNNNNN` | Pruebas RLS ✅ |
| Roles y permisos | 10 roles de funcionario + ciudadano, 28 permisos, matriz única TS→BD | 12 pruebas unitarias ✅ |
| Autenticación | Login, registro ciudadano (RHF + Zod), logout, JWT httpOnly 8 h, límite de intentos, anti-enumeración, redirección segura | Navegador ✅ |
| Rutas protegidas | Middleware + guardas de servidor; ciudadano redirigido fuera de `/admin` | Navegador ✅ |
| Página principal | Hero + eslogan, buscador, consulta de estado, 6 accesos rápidos, 8 módulos desde BD, noticias, FAQ, contacto configurable | Navegador ✅ (escritorio y 375 px) |
| Catálogo | `/servicios`, `/servicios/[modulo]`, `/tramites/[slug]` (requisitos, campos, etapas, valor, plazo), `/buscar` | Navegador ✅ |
| Consulta pública | Número + código de verificación, solo datos no personales, limitada por IP | Navegador ✅ |
| Mi Pangua (base) | Resumen, trámites con línea de tiempo, notificaciones, propiedades, obligaciones, perfil con cédula enmascarada | Navegador ✅ |
| Panel municipal (base) | Bandeja filtrada por RLS, permisos efectivos, auditoría (solo auditor) | Navegador ✅ |
| PANGUA IA (básico) | Widget flotante accesible; RAG léxico con citas; reconoce ignorancia; rechaza acciones/inyección; "mis trámites" solo con sesión | 5 consultas de prueba ✅ |
| Diseño | Paleta institucional, componentes estilo shadcn, foco visible, skip-link, `prefers-reduced-motion`, sin fuentes externas | Revisión visual |
| Build | `next build` OK; ~106 kB JS inicial por página | ✅ |

### Resultados de pruebas (ejecución real)
- `npm test`: **33/33** pruebas aprobadas (2 archivos).
- `npm run typecheck`: sin errores.
- `npm run build`: compilación exitosa.

### Errores encontrados y corregidos durante la verificación
1. PGlite no creaba la carpeta padre `.data/` → se crea antes de abrir la base.
2. `inconsistent types deduced for parameter $2` en inserciones de auditoría (login/registro/logout) → casts explícitos.
3. Panel del asistente visible al cargar (la clase `flex` anulaba `hidden`) → visibilidad condicionada.
4. Navegación desbordada en anchos intermedios y scroll horizontal por tabla → menú completo desde `xl`, `min-w-0` en columnas.

### Notas de entorno
- Se agregó la configuración `pangua-digital-dev` a `../.claude/launch.json` (archivo de herramientas del proyecto padre)
  para poder lanzar la vista previa; no se modificó código del proyecto padre.

### Limitaciones conocidas (pendientes)
- Formulario dinámico, carga de documentos, subsanación y pago simulado: **Fase 2** (la página "Iniciar solicitud" lo indica).
- Acciones del funcionario (revisar, observar, aprobar, emitir PDF/QR): **Fase 3** (el motor en BD ya existe y está probado).
- Limitador de solicitudes en memoria (una instancia). MFA no implementado (solo preparado en el modelo).
- Cálculo de fecha límite aproximado (sin feriados).
- Sin pruebas E2E Playwright todavía (ADR-009). Sin auditoría formal de accesibilidad (axe/lector de pantalla).
- PGlite admite un solo proceso sobre `.data/pglite`: no ejecutar `next build` y `next dev` a la vez.

### Próximo paso
Fase 2: motor de trámites (formularios dinámicos desde `formularios.esquema`, borrador → envío), carga de documentos
privados, catastro con mapa Leaflet, consulta/pago simulado de impuestos, y flujo ciudadano completo del permiso de construcción.
