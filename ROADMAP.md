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
- [ ] Motor de trámites: crear solicitud desde configuración (`tipos_tramite.config`)
- [ ] Formularios dinámicos (definición JSON → React Hook Form + Zod)
- [ ] Carga de documentos (almacenamiento privado local / Supabase Storage)
- [ ] Mi Pangua completo: propiedades, trámites, documentos, pagos, notificaciones,
      historial, privacidad; línea de tiempo por trámite
- [ ] Catastro: consulta de predios, ficha catastral, mapa Leaflet con predios ficticios
- [ ] Impuestos: consulta de obligaciones y pago simulado
- [ ] Registro de la Propiedad: solicitud de certificado de gravámenes (simulado)
- [ ] Flujo completo de permiso de construcción (ciudadano)

## Fase 3 — Panel municipal
- [ ] Bandeja de expedientes, asignación, revisión documental
- [ ] Observaciones y subsanación
- [ ] Aprobación/rechazo motivado con separación de funciones
- [ ] Generación PDF demostrativa con QR + página pública de verificación
- [ ] Gestión de usuarios y configuración (requisitos, tasas, plazos)
- [ ] Dashboard ejecutivo (Recharts) con filtros
- [ ] Auditoría consultable y exportación de reportes (CSV)

## Fase 4 — Integraciones demostrativas
- [~] Asistente PANGUA IA (versión FAQ/RAG léxico con citas ya activa; falta proveedor LLM opcional)
- [ ] Pagos simulados con conciliación
- [ ] Simulador de notificaciones (bandeja interna + "correo" y "WhatsApp" simulados)
- [ ] Verificación de documentos por QR
- [ ] Mapas catastrales con capas

## Fase 5 — Calidad y despliegue
- [~] Pruebas unitarias e integración (Vitest + RLS) — base creada
- [ ] Pruebas E2E (Playwright) del flujo de permiso de construcción
- [ ] Revisión de seguridad (OWASP ASVS nivel 1 como referencia)
- [ ] Revisión de accesibilidad (axe + teclado + lector de pantalla)
- [ ] Optimización de rendimiento (Lighthouse móvil)
- [ ] Manuales de usuario y administrativo, diagrama de arquitectura
- [ ] Guía de despliegue (Supabase + Vercel) — sin desplegar sin autorización
- [ ] Estimación de costos operativos y hoja de ruta a producción
