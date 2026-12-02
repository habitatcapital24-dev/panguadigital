# Estimación de costos operativos

> **Estimación referencial (diciembre 2026), no cotización.** Los precios de terceros cambian y deben
> verificarse con cada proveedor antes de presupuestar. No incluye personal, soporte, capacitación ni
> impuestos. Los volúmenes son supuestos explícitos para un cantón pequeño.

## Supuestos de uso (operación en un cantón de ~20 000–25 000 habitantes)

| Variable | Supuesto mensual |
|---|---|
| Cuentas ciudadanas activas | 1 500 |
| Expedientes nuevos | 600 |
| Documentos subidos | 2 500 (≈ 3 GB acumulados al año) |
| Correos transaccionales | 8 000 |
| Mensajes de WhatsApp (con consentimiento) | 2 000 |
| Consultas a PANGUA IA | 5 000 |

## Escenario A — Demostración controlada (como está hoy)

| Concepto | Costo mensual aprox. |
|---|---|
| Servidor virtual pequeño (1–2 vCPU, 2 GB) con volumen y respaldo | USD 6–20 |
| Dominio de demostración (no `.gob.ec`) | USD 1–3 (prorrateado) |
| Certificado TLS (Let's Encrypt) | USD 0 |
| Correo / WhatsApp / pagos | USD 0 (simulados) |
| PANGUA IA | USD 0 en modo extractivo |
| **Total** | **≈ USD 7–23 / mes** |

## Escenario B — Producción piloto (tras la hoja de ruta)

| Concepto | Supuesto | Costo mensual aprox. |
|---|---|---|
| Base de datos + Auth + Storage gestionados (p. ej. Supabase plan Pro + cómputo pequeño) | 1 proyecto, < 8 GB BD, < 100 GB archivos | USD 25–75 |
| Hosting de la aplicación (p. ej. Vercel Pro o contenedor gestionado) | 1–2 desarrolladores, tráfico bajo | USD 20–60 |
| Correo transaccional (dominio verificado del GAD) | 8 000 correos | USD 1–20 |
| WhatsApp Business vía proveedor autorizado | 2 000 mensajes de utilidad | USD 20–100 (tarifa por mensaje según Meta + comisión del proveedor) |
| Pasarela de pagos | según convenio | comisión por transacción (no fija) |
| Firma electrónica | certificados de funcionarios + firmas | según proveedor acreditado |
| Monitoreo, logs y alertas | plan básico | USD 0–30 |
| Respaldos externos | 50–100 GB | USD 2–10 |
| **Subtotal infraestructura (sin pagos ni firma)** | | **≈ USD 70–300 / mes** |

### PANGUA IA con Claude (opcional)

Precios de Anthropic para `claude-opus-5-5` al 3-nov-2026: USD 4 por millón de tokens de entrada y USD 20
por millón de salida. Supuesto por consulta: ~2 000 tokens de entrada (instrucciones + 4 fragmentos) y
~800 de salida (incluye razonamiento adaptativo a esfuerzo `medium`).

| | Por consulta | 5 000 consultas/mes |
|---|---|---|
| Entrada | 2 000 × 4 / 10⁶ = USD 0,008 | USD 40 |
| Salida | 800 × 20 / 10⁶ = USD 0,016 | USD 80 |
| **Total** | **≈ USD 0,024** | **≈ USD 120 / mes** |

Con el modo extractivo por defecto el costo es cero. Bajar el esfuerzo o usar un modelo más económico
reduce el costo y puede afectar la calidad: es una decisión del operador que debe medirse con consultas reales.

## Costos únicos previsibles antes de producción
- Revisión legal (LOPDP, términos, ordenanzas aplicables) y evaluación de impacto en protección de datos.
- Prueba de penetración externa.
- Integraciones con convenio (pagos, Registro de la Propiedad, firma electrónica, WhatsApp).
- Migración de datos catastrales y tributarios reales, con depuración.
