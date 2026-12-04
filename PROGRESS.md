# PROGRESS — Registro de avances

## 2026-12-03 · Guion de demostración para el GAD (rama `guion-demostracion`)

### Resultados (ejecución real)
- `npm run typecheck`: sin errores.
- `npm test` (Vitest): **123/123** (3 nuevas: concepto del pago para Finanzas, adjuntos de los expedientes de ejemplo y fechas coherentes).
- `npm run test:e2e`: **30/30**.
- Recorrido completo ensayado en el navegador sobre un build de producción con base nueva (puerto 3300, `.data/guion`):
  - búsqueda, ficha del permiso ($203,87 para 120 m²), normativa, calculadora ($89,00) y PANGUA IA;
  - subsanación de `PAN-2026-000002`, solicitud de pago, pago simulado con comprobante, aprobación, emisión de `PGD-…` y verificación pública;
  - dashboard de `admin@`, Recaudación de `finanzas@` y Auditoría de `auditor@`.
- Tras los cambios se comprobó: el expediente observado muestra «Faltan 1 documento(s)», un adjunto sembrado se descarga (PDF, 200) y la subida de los planos quita el aviso.
- No se ensayó en el navegador: la calificación del servicio (revisada en el código: aparece con el trámite finalizado) y el ingreso de Valle Verde (cubierto por las pruebas RLS y E2E).

### Implementado
- [docs/guion-demostracion.md](docs/guion-demostracion.md): preparación, 11 pasos con qué hacer, qué se ve y qué decir, valores esperados, cierre, preguntas probables y qué hacer si algo falla.
- [docs/demo/planos-estructurales-ficticios.pdf](docs/demo/planos-estructurales-ficticios.pdf) para subir en vivo.
- Hallazgos del ensayo, corregidos (ADR-028):
  - los expedientes de ejemplo tenían 13 requisitos «Sin archivo». Ahora llevan adjuntos ficticios; al observado solo le faltan los planos que pide la observación;
  - fechas incoherentes («Enviado 28 nov» con «recibido» el 1 dic; observación con la hora actual);
  - Recaudación mostraba el concepto vacío para Finanzas. La migración 0011 añade `app.concepto_pago` y el contribuyente oculto se muestra como «Reservado».
- `npm run db:reset` borra también `.data/archivos`.

### Pendiente
- Ejecutar `npm run db:reset` antes de la presentación para que la base de desarrollo tenga los adjuntos.
- Los cuadros de confirmación de «Aprobar» y «Emitir» son nativos del navegador (`confirm()`).

## 2026-12-03 · Normativa de Pangua, segunda entrega: predial, seguridad, Registro y agua

### Resultados (ejecución real)
- `npm run typecheck`: sin errores.
- `npm test` (Vitest): **120/120** (11 nuevas en `tests/calculos-pangua.test.ts`).
- `npm run test:e2e`: **30/30**. Incluye la calculadora (flujo, valores inválidos en la URL y axe) y el desglose del predial en «Mis pagos», también auditado con axe.
- Revisión en navegador a 375 px: calculadora sin desborde horizontal; el predial rural de USD 31.000 da USD 34,07.
- La primera corrida E2E falló por el limitador de inicio de sesión: 20 por IP en 15 minutos, y la suite ya usaba exactamente 20. Se evitó añadir otro inicio de sesión en lugar de relajar el límite.

### Implementado
- 10 PDF recibidos (`PLATAFORMA PANGUA`): 3 eran idénticos a los ya incorporados (SHA-256) y 7 se copiaron a `docs/normativa/fuentes/`. La N.º 152 del Registro de la Propiedad estaba escaneada: se leyó con OCR y sus tablas se comprobaron contra la imagen.
- `src/lib/calculos-pangua.ts` (funciones puras):
  - predial urbano (N.º 31) y rural por tramos (N.º 30);
  - tasa de seguridad ciudadana (N.º 20);
  - descuento urbano por pronto pago;
  - aranceles del Registro por cuantía e hipotecas (N.º 152);
  - planilla de agua por rangos (N.º 13).
- Migración 0010: `detalle` y `base_legal` en `obligaciones_tributarias`. El predial 2026 de Pangua se siembra con su desglose, que se muestra en «Mis pagos» y en la ficha del predio.
- Catálogo de Pangua:
  - certificado de avalúos (requisitos y 8 días);
  - certificados del Registro con su base legal;
  - inscripción de escrituras con la tabla de aranceles;
  - patente con la tasa de seguridad de 1 por mil del patrimonio;
  - 2 trámites informativos nuevos: certificado de bienes y tarifas de agua.
- PANGUA IA: 8 fragmentos nuevos (16 en total).
- Calculadora pública `/normativa/calculadora`; ADR-027; [docs/normativa-pangua.md](docs/normativa-pangua.md) con 12 puntos por confirmar.

### Pendiente
- Anexos del PUGS (polígonos, lote mínimo, COS, alturas), ordenanza de patentes y ordenanza sustitutiva de agua potable de 2024.
- El pago simulado no aplica descuentos, recargos, mora ni exenciones; la ordenanza no fija el «recargo de ley».
- `npm run db:reset` para ver los cambios en la base de desarrollo.

## 2026-12-03 · Normativa de Pangua como referencia (rama `normativa-pangua`; `master` = Fase 5)

### Resultados (ejecución real)
- `npm run typecheck`: sin errores.
- `npm test` (Vitest): **109/109** (5 nuevas: tasas calculadas según la ordenanza, zona urbana/rural, valores maliciosos, Valle Verde sin cambios).
- `npm run test:e2e`: **27/27**. Incluye el ciclo completo del permiso con 13 documentos obligatorios y pago de USD 203,87 (120 m²), y axe en `/normativa` y `/tramites/fraccionamiento`.
- Revisión en navegador (build de producción, base nueva en `.data/e2e`): ficha del permiso con desglose de tasas y base normativa; página `/normativa`; sin errores de consola.

### Implementado
- 3 ordenanzas públicas copiadas en `docs/normativa/fuentes/` (ORD-11 de tasas leída con OCR y tablas comprobadas contra la imagen; ORD-26 de construcciones; ordenanza de fraccionamientos).
- Migración 0009: tasas por fórmula (`monto + valor_unitario × campo`, con zona opcional), calculadas en el servidor mientras el expediente está en borrador.
- Solo en Pangua: 6 trámites ajustados (requisitos, tasas en % del SBU USD 482, plazos y vigencias) y 2 nuevos informativos; obra menor y fraccionamiento pasan a «en línea».
- PANGUA IA cita la ordenanza como fuente y suma 8 fragmentos de conocimiento.
- Página pública `/normativa`, enlace en el pie y [docs/normativa-pangua.md](docs/normativa-pangua.md); ADR-026.
- Script `npm run e2e:servidor` para revisar el build de E2E sin tocar la base de desarrollo.

### Pendiente
- Las otras 13 ordenanzas (en el proyecto de claude.ai, no accesible desde aquí), PDOT/PUGS y la ordenanza del Registro de la Propiedad.
- Confirmar con el GAD los 6 puntos de [docs/normativa-pangua.md](docs/normativa-pangua.md) y el SBU vigente.
- La base de desarrollo (`.data/pglite`) conserva la siembra anterior: `npm run db:reset` para ver los cambios en `npm run dev`.

## 2026-12-02 · Fase 5: Calidad y despliegue — COMPLETADA (rama `fase-5`; `master` = Fase 4)

### Resultados (ejecución real)
- `npm run typecheck`: sin errores.
- `npm test` (Vitest): **104/104**.
- `npm run test:e2e` (Playwright, build de producción en el puerto 3200): **25/25**
  - Ciclo completo del permiso de construcción con 4 actores (criterios de aceptación del proyecto).
  - 8 escenarios de seguridad (ver [docs/seguridad.md](docs/seguridad.md)).
  - Accesibilidad axe WCAG 2.2 AA en 25 páginas: **0 violaciones** tras correcciones; teclado ("saltar al contenido", foco visible).
  - 3 pruebas móviles (Pixel 7): sin desbordes, menú, objetivos táctiles.

### Implementado
- Seguridad: revocación de sesión al cerrar sesión (migración 0008 + claim `ems`), CSP/HSTS/COOP en producción,
  Next.js 15.5.25 → 15.5.29 (avisos críticos), paginación de auditoría acotada. Avisos de `zod` y `postcss` aceptados con justificación.
- Accesibilidad: `<dl>` válido en la ficha de trámite; nombre accesible del botón "Salir" coherente con su texto.
- Despliegue demostrativo: `Dockerfile` y `.dockerignore` (**no construido**: Docker no está instalado en este equipo).
- Documentación en `docs/`: arquitectura (diagramas), manual de usuario, manual administrativo, despliegue,
  seguridad, accesibilidad, costos, limitaciones, hoja de ruta a producción.

### Errores encontrados y corregidos por las pruebas E2E
1. Revocación: un token emitido en el mismo segundo del cierre seguía valiendo (resolución de `iat`) → claim en milisegundos.
2. Accesibilidad: lista de definición mal formada en la ficha de trámite; botón "Salir" con nombre accesible distinto del visible.
3. Selectores de prueba ambiguos (anunciador de rutas de Next.js con `role=alert`, textos repetidos) → selectores acotados.

### Pendiente
- Revisión manual de accesibilidad (lector de pantalla, zoom 200 %); Lighthouse; pruebas de carga; prueba de penetración externa.
- Construir y probar la imagen Docker en un equipo con Docker.
- Todo lo listado en [docs/hoja-de-ruta-produccion.md](docs/hoja-de-ruta-produccion.md) y [docs/limitaciones.md](docs/limitaciones.md).

## 2026-12-02 · Fase 4: Integraciones demostrativas — COMPLETADA (rama `fase-4`; `master` = Fase 3)

### Implementado y verificado
| Área | Detalle | Verificación |
|---|---|---|
| Notificaciones salientes | Migración 0007: cola por preferencia (correo por defecto, WhatsApp con consentimiento), despachador, simuladores de canal, simulador en el panel | Navegador ✅: pago solicitado → correo + WhatsApp de María "entregado (simulado)", destinos enmascarados |
| Recordatorios | Vencimientos (≤15 días), subsanación (>5 días), pagos (>3 días), plazos internos al funcionario; deduplicados 7 días | Navegador ✅ (1 de pago, 2 de plazos) + pruebas de deduplicación |
| Cron | `/api/cron/recordatorios` y `/notificaciones` con `Bearer CRON_SECRET`; deshabilitado sin secreto | `curl` → 401 sin secreto ✅ |
| Preferencias | Perfil: opción de WhatsApp; Mi Pangua muestra por qué canales salió cada aviso | Navegador ✅ |
| Avisos al funcionario | Tarjeta de avisos (plazos vencidos) en la bandeja | Prueba de BD ✅ |
| Mapa catastral | `/admin/catastro`: capas uso de suelo (paleta validada), trámites activos, impuestos (solo Finanzas), cabeceras; búsqueda por clave; tabla equivalente | Navegador ✅ (46 predios, búsqueda y popup) |
| PANGUA IA | `ProveedorIA` + `ProveedorAnthropic` (SDK oficial, opcional); modo extractivo por defecto | 9 pruebas con cliente sustituido ✅ — **sin prueba contra la API real** |
| Registro de la Propiedad | `RegistroPropiedad` + simulador; tarjeta en expedientes registrales | Prueba unitaria ✅ — **no verificado en navegador** (el panel estaba en uso) |

### Resultados de pruebas (ejecución real)
- `npm test`: **104/104** (nuevas: notificaciones 10, asistente IA 9, integraciones 1).
- `npm run typecheck`: sin errores. Build de producción: exitoso (compilado en `.next-build` con `NEXT_DIST_DIR`).

### Errores encontrados y corregidos
1. La lista del simulador de notificaciones salía vacía: el `join` con `notificaciones` filtraba por RLS los avisos
   ajenos → `left join` (el tipo de avisos ajenos no se revela) + prueba de regresión.
2. Una prueba de recordatorios esperaba un aviso que ya había sido deduplicado (error de la prueba, no del código).

### Limitaciones
- El proveedor de IA no se probó contra la API real (requiere credenciales y autoriza costos por uso).
- Correo y WhatsApp reales no existen: requieren proveedor autorizado, dominio verificado / plantillas aprobadas y consentimiento.
- En el mapa, "trámites activos" cuenta solo los expedientes visibles para el rol (RLS).
- `@anthropic-ai/sdk` obligó a actualizar `zod` a 3.25.

## 2026-12-02 · Fase 3: Panel municipal — COMPLETADA (rama `fase-3`, sobre `fase-2`)

### Ciclo completo verificado en el navegador (criterios de aceptación del proyecto)
| Paso | Actor | Resultado |
|---|---|---|
| Subsanación con documento | Ciudadana | `PAN-2026-000002` observado → en revisión |
| Revisión, solicitud de pago | Planificación | Bandeja por competencia; *Aprobar* oculto sin pago; → pendiente de pago |
| Pago simulado | Ciudadana | Comprobante `CMP-2026-000254` (numeración continua tras el histórico) + PDF con QR |
| Aprobación y emisión | Planificación | → aprobado → permiso `PGD-85A2DA1C5F` emitido → finalizado |
| Verificación QR | Público | `/verificar/PGD-85A2DA1C5F`: "registrado y vigente", sin datos personales |
| Dashboard | Administración | "Recaudado hoy $45,00" refleja el pago; series, mapa por parroquia y filtros |
| Descarga y calificación | Ciudadana | Descarga el PDF de su permiso (200) y califica 5/5 |
| Exportaciones | Administración | CSV de expedientes y PDF de resumen (200); CSV de auditoría negado sin permiso (403) |

### Implementado
- Migraciones **0004** (competencia, acciones del funcionario, emisión/anulación, conciliación, roles y cuentas,
  auditoría automática de configuración, encuestas, indicadores, registro de proyectos de inversión, verificación de
  comprobantes), **0005** (pago antes de aprobar) y **0006** (pagos visibles para quien tramita).
- Panel: bandeja, expediente con acciones según permisos, dashboard ejecutivo, recaudación, usuarios y roles,
  configuración de trámites, auditoría. Navegación filtrada por permisos.
- PDF (pdf-lib + QR vectorial): permiso, certificados, resoluciones, comprobantes y reporte ejecutivo; adaptador de firma (sin firma).
- Histórico ficticio determinístico para el dashboard (solo desarrollo).

### Resultados de pruebas (ejecución real)
- `npm test`: **84/84** (permisos 12 · RLS 21 · motor 17 · unidades F2 10 · panel municipal 18 · documentos F3 6).
- `npm run typecheck`: sin errores. `npm run build`: exitoso (dashboard 248 kB por Recharts; resto ≈106–115 kB).

### Errores encontrados y corregidos durante la verificación
1. Un funcionario con `expedientes.revisar` de otro departamento podía mover expedientes ajenos → `app.puede_gestionar` en `cambiar_estado` (ADR-014).
2. Se podía aprobar un trámite con valor sin pago → trigger (0005) + botón oculto.
3. Quien aprueba no veía el pago (solo Finanzas) → política de visibilidad (0006).
4. Límite de 2 años del dashboard calculaba 732 días por mezcla UTC/hora local → aritmética UTC.

### No verificado / limitaciones
- **Diseño visual del PDF no inspeccionado**: no hay rasterizador de PDF en este equipo; se validó estructura
  (PDF válido, páginas, metadatos) y respuesta 200 del endpoint real. Revisar visualmente abriendo un PDF.
- El navegador integrado trata los PDF como descarga (muestra diálogo de guardado).
- El CSV de expedientes no muestra parroquia a roles sin `catastro.ver` (efecto de RLS, intencional).
- La línea de tiempo del ciudadano ordena por etapas configuradas, no estrictamente por fecha.
- Un error transitorio de `next dev` ("Unexpected end of JSON input") apareció una vez al arrancar; no se reprodujo.
- Pendiente: alta de funcionarios por invitación con MFA; simulador de correo/WhatsApp (Fase 4); E2E Playwright (Fase 5).

## 2026-12-02 · Fase 2: Portal ciudadano — COMPLETADA (rama `fase-2`)

### Implementado y verificado
| Área | Detalle | Verificación |
|---|---|---|
| Migración 0003 | `requisito_id` en documentos, contadores correlativos, triggers de integridad, `enviar_expediente`, `subsanar_expediente`, pagos simulados, borrado controlado, actividad propia | 17 pruebas de BD ✅ |
| Motor de trámites | Borrador (sin duplicados) → formulario dinámico → documentos → envío con validación de campos y documentos obligatorios en BD → número de expediente | Navegador ✅ (PAN-2026-000004) |
| Formularios dinámicos | Esquema en `formularios.esquema` → mismo Zod en navegador y servidor; mensajes en español | Unidad ✅ + navegador ✅ |
| Documentos | Carga por requisito, validación por firma binaria (rechazó HTML disfrazado de PDF), SHA-256, almacenamiento privado, descarga con enlace firmado de 5 min | Navegador ✅ (firma alterada → 403) |
| Subsanación | Ver observaciones, adjuntar, responder → vuelve a revisión, observación marcada subsanada | Navegador ✅ (PAN-2026-000002) |
| Pagos | Obligaciones con recordatorio de vencimiento, diálogo de confirmación, pago simulado, comprobante `CMP-…` con marca "DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL", imprimible | Navegador ✅ |
| Catastro | Mis propiedades con mapa Leaflet/OSM, ficha catastral (superficies, linderos, avalúos, titularidad, historial, impuestos, trámites del predio, accesos a solicitudes con predio precargado) | Navegador ✅ |
| Mi Pangua | 8 secciones con navegación: resumen, trámites, propiedades, pagos, documentos, notificaciones (marcar leídas), actividad, perfil y privacidad | Navegador ✅ (escritorio y 375 px) |
| Sesión | Revalidación contra BD en cada request (cuenta activa + roles actuales) | Navegador ✅ |

### Resultados de pruebas (ejecución real)
- `npm test`: **60/60** (permisos 12 · RLS 21 · motor de trámites 17 · unidades Fase 2 10).
- `npm run typecheck`: sin errores. `npm run build`: exitoso.

### Errores encontrados y corregidos durante la verificación
1. Token de una cuenta inexistente seguía abriendo sesión (datos protegidos por RLS, pero sesión aparente) → revalidación en BD (ADR-013).
2. Mensajes "Required" en inglés para campos vacíos → validación obligatoria explícita en español.
3. Fechas de calendario mostradas un día antes (UTC → Guayaquil) y recordatorio de vencimiento ausente → columnas `date` como texto y formato sin conversión de zona.
4. Tamaño "0 KB" en archivos pequeños; confirmación de envío desaparecía → formato de tamaño y aviso persistente de "Solicitud recibida".

### Limitaciones conocidas
- La ventanilla de inversiones crea un expediente pero aún no un registro en `proyectos_inversion`.
- Historial registral autorizado y directorio comercial: solo informativos.
- Sin antivirus sobre archivos subidos (se valida tipo y tamaño). Previsto para producción.
- Pago simulado siempre aprobado (no hay escenario de rechazo).
- El navegador integrado no permite elegir archivos manualmente; la carga se probó inyectando archivos de prueba en el `input` real.

### Próximo paso
Fase 3: acciones del funcionario (tomar, observar, solicitar pago, aprobar/rechazar), PDF con QR y página
pública de verificación, dashboard ejecutivo, gestión de usuarios/configuración y exportación de reportes.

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
