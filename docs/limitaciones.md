# Registro de limitaciones conocidas

Estado al cierre de la Fase 5 (2026-12-02). Cada fase registra además sus hallazgos en [PROGRESS.md](../PROGRESS.md).

## Naturaleza del prototipo
- Prototipo demostrativo, **sin autorización del GAD** y sin validez legal. Personas, predios y expedientes
  son ficticios. En Pangua, requisitos, tasas, el predial 2026 y los aranceles del Registro toman como **referencia**
  9 ordenanzas públicas (ver [normativa-pangua.md](normativa-pangua.md)). Es una interpretación no validada por el GAD,
  con un SBU de referencia que debe actualizarse cada año. Los demás valores (p. ej. la patente) son inventados.
- Faltan los anexos del PUGS (zonificación por polígono, lote mínimo, COS y alturas). Las exenciones, los descuentos por
  pronto pago, los recargos y el interés de mora no se aplican al pago simulado; la calculadora solo los describe.
- En el panel solo se edita el monto fijo de una tasa; el valor por m² o por lote se cambia en la base de datos.
- No se afirma cumplimiento de la LOPDP ni de otra normativa: requiere evaluación especializada.

## Plataforma
- Base PostgreSQL embebida (PGlite): **un solo proceso**; no apta para varias réplicas ni hosting serverless.
- Autenticación propia compatible con Supabase, **sin MFA**, sin recuperación de contraseña ni verificación de correo.
- Limitador de intentos en memoria (se reinicia con el proceso; no se comparte entre instancias).
- CSP con `'unsafe-inline'` para scripts (los scripts de arranque de Next.js); falta CSP con nonce.
- Documentos en carpeta local, **sin antivirus** (se valida tipo real y tamaño).
- `Dockerfile` escrito pero **no construido** en el equipo de desarrollo (sin Docker).

## Funcionalidad
- Integraciones **simuladas**: pagos (siempre aprobados), correo, WhatsApp, Registro de la Propiedad. Firma
  electrónica inexistente (los PDF lo declaran).
- PANGUA IA con Claude **no probado contra la API real** (sin credenciales; las llamadas generan costo).
- Fechas límite calculadas en días hábiles aproximados (sin feriados).
- La línea de tiempo del ciudadano sigue el orden de las etapas configuradas, no estrictamente el cronológico.
- Sin alta de funcionarios desde el panel (se siembran); sin exportación ni eliminación de cuenta ciudadana.
- Historial registral y directorio comercial: informativos o simulados.
- La ventanilla de inversiones registra proyectos, pero no tiene panel de seguimiento propio.

## Dependencias (avisos de `npm audit` aceptados)
- `zod` 3.x — agotamiento de memoria con colecciones restringidas muy grandes. La app no valida arreglos
  enviados por usuarios; corregir requiere migrar a zod 4 (incluye el adaptador de formularios).
- `postcss` incluido en Next.js 15 — solo procesa las hojas de estilo propias en la compilación; corregir
  requiere Next.js 16 (versión mayor).
- Next.js se actualizó a 15.5.29 para cerrar los avisos críticos de 15.5.25.

## Verificación
- Diseño visual de los PDF no inspeccionado en el equipo de desarrollo (sin rasterizador); se validó estructura
  y respuesta del servidor.
- Accesibilidad: auditoría automática (axe) y pruebas de teclado básicas; **falta revisión manual** con lector
  de pantalla y zoom.
- Sin pruebas de carga, sin Lighthouse y sin prueba de penetración externa.
