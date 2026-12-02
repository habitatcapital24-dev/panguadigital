# Hoja de ruta hacia producción

El prototipo demuestra el flujo completo con datos ficticios. Para operar con ciudadanos reales hacen falta
cambios técnicos, legales e institucionales. Orden sugerido:

## Etapa 0 — Habilitantes (antes de escribir más código)
- [ ] Convenio con el GAD: alcance, competencias, ordenanzas aplicables, responsable del tratamiento de datos.
- [ ] Evaluación de impacto en protección de datos (LOPDP) y revisión legal de avisos y términos.
- [ ] Validación de requisitos, tasas y plazos reales por cada departamento (hoy son referenciales).
- [ ] Definir el modelo de soporte y operación (quién atiende incidentes, horarios, SLA).

## Etapa 1 — Plataforma (4–6 semanas)
- [ ] Adaptador `pg` para Supabase/PostgreSQL gestionado (sustituye PGlite).
- [ ] Supabase Auth: registro, recuperación de contraseña, verificación de correo, **MFA obligatorio para funcionarios**,
      alta de funcionarios por invitación.
- [ ] Supabase Storage (bucket privado, URLs firmadas) y escaneo antivirus de archivos.
- [ ] Limitador de solicitudes compartido; CSP con nonce por petición.
- [ ] Migrar `zod` a v4 y Next.js a la siguiente versión mayor (cierra los avisos de `npm audit` aceptados).
- [ ] Observabilidad: logs estructurados, métricas, alertas, trazas.
- [ ] Copias de seguridad diarias + PITR, pruebas de restauración, política de retención y borrado.

## Etapa 2 — Integraciones con convenio (en paralelo, según autorizaciones)
- [ ] Pagos: pasarela o banco autorizado, webhook firmado, conciliación automática con el sistema contable.
- [ ] Firma electrónica de documentos por proveedor acreditado (PAdES) y verificación de firma en `/verificar`.
- [ ] Correo transaccional con dominio del GAD (SPF/DKIM/DMARC); WhatsApp Business con plantillas aprobadas.
- [ ] Registro de la Propiedad: el mecanismo que el Registro autorice (no se asume API).
- [ ] Catastro y tributos: carga inicial y sincronización con los sistemas vigentes del GAD.

## Etapa 3 — Calidad y salida a producción
- [ ] Pruebas E2E en staging con datos anonimizados; pruebas de carga.
- [ ] Auditoría de accesibilidad manual (teclado, NVDA/TalkBack, zoom 200 %) además de axe.
- [ ] Prueba de penetración externa y corrección de hallazgos.
- [ ] Piloto con un grupo acotado de trámites (p. ej. certificado catastral y pago predial), capacitación de funcionarios.
- [ ] Apertura gradual de módulos; medición de tiempos, satisfacción y recaudación.

## Etapa 4 — Escalamiento SaaS multi-municipio
- [ ] Alta de municipios por configuración (marca autorizada, dominio, departamentos, trámites, tasas).
- [ ] Panel de administración de plataforma y aislamiento por municipio verificado con pruebas automáticas.
- [ ] Modelo comercial y contrato de servicio por municipio.
