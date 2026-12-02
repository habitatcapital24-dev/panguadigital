# ROADMAP — PANGUA DIGITAL

Horizonte orientativo: 30 días · Presupuesto referencial MVP: USD 1.000.
Leyenda: `[x]` hecho y verificado · `[~]` parcial · `[ ]` pendiente.

## Fase 1 — Fundamentos
- [x] Repositorio Git y estructura del proyecto
- [x] Arquitectura (Next.js + Postgres/PGlite + adaptadores) documentada
- [x] Sistema de diseño (paleta institucional, componentes UI base)
- [x] Página principal (hero, buscador, accesos rápidos, 8 módulos, consulta de estado,
      noticias, FAQ, contacto configurable, asistente flotante)
- [x] Navegación responsive y banner de PROTOTIPO DEMOSTRATIVO
- [x] Autenticación (login, registro ciudadano, sesión JWT httpOnly, cierre de sesión)
- [x] Modelo de datos multi-tenant + migraciones SQL + RLS + seed reproducible
- [x] Roles (10) y permisos granulares; rutas protegidas por rol
- [x] Catálogo de trámites por módulo (configurable desde BD)

## Fase 2 — Portal ciudadano
- [x] Motor de trámites: borrador → envío con validación en BD (`app.enviar_expediente`)
- [x] Formularios dinámicos (definición JSON → React Hook Form + Zod, mismo esquema en servidor)
- [x] Carga de documentos (almacenamiento privado local, firma binaria, enlaces temporales firmados)
- [x] Mi Pangua completo: resumen, trámites, propiedades, pagos, documentos, notificaciones,
      actividad, perfil y privacidad; línea de tiempo por trámite
- [x] Catastro: mis predios, ficha catastral (avalúos, linderos, historial), mapa Leaflet con predios ficticios
- [x] Impuestos: obligaciones, recordatorio de vencimiento, pago simulado y comprobante
- [x] Registro de la Propiedad: solicitud de certificado de gravámenes por el motor (emisión PDF: Fase 3)
- [x] Flujo ciudadano del permiso de construcción: solicitar → adjuntar → enviar → subsanar → pagar
- [ ] Ventanilla de inversiones: registrar también en `proyectos_inversion` (hoy solo genera expediente)
- [ ] Historial registral autorizado y directorio comercial (pendientes, informativos por ahora)

## Fase 3 — Panel municipal
- [x] Bandeja por competencia (filtros, vencidos primero, paginación), toma y asignación
- [x] Revisión documental (aceptar/observar) y observaciones notificadas
- [x] Aprobación/negativa motivada; pago obligatorio antes de aprobar; sin autoaprobación
- [x] PDF demostrativos con QR (permiso, certificados, resoluciones, comprobantes, reporte) + verificación pública
- [x] Anulación de documentos visible en la verificación
- [x] Gestión de roles y suspensión de cuentas (sin automodificación)
- [x] Configuración de plazos, modalidad, requisitos y tasas, con auditoría automática del valor anterior
- [x] Dashboard ejecutivo (Recharts + mapa por parroquia) con filtros de fecha, departamento, parroquia y servicio
- [x] Auditoría consultable; exportación CSV (expedientes, auditoría) y PDF (resumen ejecutivo)
- [x] Recaudación y conciliación de pagos (Finanzas); encuesta de satisfacción ciudadana
- [ ] Alta de funcionarios por invitación con MFA

## Fase 4 — Integraciones demostrativas
- [x] Asistente PANGUA IA: proveedor intercambiable (`ProveedorIA`), implementación con Claude (SDK oficial) opcional por entorno; modo extractivo por defecto
- [~] Prueba del proveedor de IA contra la API real (pendiente: requiere credenciales y autorización de costos)
- [x] Pagos simulados con conciliación (Fases 2–3)
- [x] Simulador de notificaciones: cola de correo y WhatsApp según preferencias, despachador con adaptadores simulados, vista en el panel
- [x] Recordatorios automáticos (vencimientos, subsanación, pagos, plazos internos) con deduplicación y endpoint cron protegido
- [x] Verificación de documentos por QR (Fase 3)
- [x] Mapa catastral del funcionario con capas (uso de suelo, trámites activos, impuestos, cabeceras) y búsqueda por clave
- [x] Capa de integración del Registro de la Propiedad (interfaz + simulador; sin asumir API oficial)

## Fase 5 — Calidad y despliegue
- [~] Pruebas unitarias e integración (Vitest + RLS) — base creada
- [ ] Pruebas E2E (Playwright) del flujo de permiso de construcción
- [ ] Revisión de seguridad (OWASP ASVS nivel 1 como referencia)
- [ ] Revisión de accesibilidad (axe + teclado + lector de pantalla)
- [ ] Optimización de rendimiento (Lighthouse móvil)
- [ ] Manuales de usuario y administrativo, diagrama de arquitectura
- [ ] Guía de despliegue (Supabase + Vercel) — sin desplegar sin autorización
- [ ] Estimación de costos operativos y hoja de ruta a producción
