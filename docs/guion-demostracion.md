# Guion de demostración para el GAD Municipal de Pangua

Recorrido de unos **20 minutos** (más preguntas) para presentar PANGUA DIGITAL a autoridades y
directores del GAD. Sigue un caso completo: una ciudadana corrige un permiso de construcción
observado, el funcionario lo revisa, ella paga (simulado) y recibe el permiso con código QR
verificable. Cada paso indica **qué hacer**, **qué se ve** y **qué decir**.

> Todo lo que se muestra es ficticio: personas, predios, pagos y documentos. Es un prototipo de
> HabitatCapital, no un servicio oficial del GAD, y ningún documento tiene validez legal.

## Mensaje central (para abrir y cerrar)

1. **El ciudadano hace el trámite desde donde esté**: ve requisitos y valores antes de empezar,
   adjunta documentos, corrige observaciones y paga en línea.
2. **El funcionario trabaja con una bandeja ordenada**: cada departamento ve solo lo suyo, todo
   queda registrado y los documentos salen con un código que cualquiera puede verificar.
3. **La Alcaldía ve los datos en tiempo real**: trámites, plazos, recaudación y satisfacción.

---

## Antes de la reunión

| ✔ | Preparación |
|---|---|
| ☐ | En la carpeta del proyecto: `npm install` (solo la primera vez). |
| ☐ | **Base limpia**: detén el servidor y ejecuta `npm run db:reset`. Así cada presentación empieza con el expediente `PAN-2026-000002` observado. |
| ☐ | `npm run dev` y abre `http://localhost:3100`. El primer arranque tarda unos 20 s (siembra ~12 meses de histórico ficticio). |
| ☐ | Abre **dos ventanas** del navegador: una normal para la ciudadana y otra privada (incógnito) para los funcionarios. Así cada una mantiene su sesión y no hace falta entrar y salir. |
| ☐ | Ten a mano el archivo [`docs/demo/planos-estructurales-ficticios.pdf`](demo/planos-estructurales-ficticios.pdf) (se sube en el paso 5). |
| ☐ | Conexión a internet si quieres mostrar el mapa del dashboard (usa teselas de OpenStreetMap). Sin internet, el resto funciona y cada gráfico tiene «Ver datos en tabla». |
| ☐ | Proyecta con zoom del navegador al 110–125 %. La interfaz también funciona en el celular. |

**Si ensayas antes**, vuelve a ejecutar `npm run db:reset` al terminar: el recorrido cambia el
estado del expediente `PAN-2026-000002`.

**Límite de ingresos**: por seguridad, cada cuenta admite 5 ingresos en 15 minutos (y 20 por
equipo). Con las dos ventanas abiertas se ingresa una sola vez por cuenta. Si aparece «Demasiados
intentos», espera 15 minutos o reinicia `npm run dev`.

### Cuentas que se usan

Contraseña de todas: `Demo.Pangua.2026` (también aparece en la pantalla de ingreso).

| Ventana | Cuenta | Quién es |
|---|---|---|
| Normal | `ciudadana@demo.pangua.test` | María Demo Ficticia, ciudadana con 2 predios y 2 trámites |
| Privada | `planificacion@demo.pangua.test` | Pablo, Planificación y Urbanismo (único rol que aprueba permisos de construcción) |
| Privada | `admin@demo.pangua.test` | Ana, administradora general (dashboard) |
| Privada | `finanzas@demo.pangua.test` | Fernanda, Finanzas (recaudación y conciliación) |
| Opcional | `auditor@demo.pangua.test`, `ciudadano@demo.valleverde.test` | Auditoría y aislamiento entre municipios |

---

## Recorrido

### 1. Portada y búsqueda · 2 min — *sin sesión*

**Hacer**: abrir la portada. Mostrar la franja superior «PROTOTIPO DEMOSTRATIVO». Escribir
`permiso de construcción` en el buscador.

**Se ve**: resultados por lenguaje natural (obra mayor, obra menor, regularización, habitabilidad).

**Decir**: «El ciudadano no necesita saber cómo se llama el trámite en la ordenanza: lo busca como
lo diría en ventanilla. Funciona igual en el celular».

### 2. Requisitos y valores del permiso · 2 min

**Hacer**: abrir **Permiso de construcción (obra mayor, más de 40 m²)**.

**Se ve**:
- 15 requisitos (13 obligatorios y 2 «si aplica»).
- Las etapas del trámite y un plazo de 15 días hábiles.
- El valor: «$13,00 más valores según el área». Se desglosa en formularios ($10 + $3), permiso y aprobación de planos ($0,63 por m² cada uno) y planos estructurales ($0,34 por m²).
- La base normativa: Ordenanza N.º 26 (2025) y N.º 11 (2024).

**Decir**: «Los requisitos y las tasas salen de las ordenanzas públicas del cantón. Con el SBU 2026
de USD 482, una vivienda de 120 m² pagaría $203,87. Ese es el caso que vamos a seguir. Antes de
salir de casa el ciudadano ya sabe qué llevar y cuánto pagará».

### 3. Normativa y calculadora · 2 min

**Hacer**: pie de la ficha → «Ver normativa de referencia» (o `/normativa`) → botón
**Calculadora de predial, Registro de la Propiedad y agua**.

| Prueba en la calculadora | Resultado esperado |
|---|---|
| Predial, avalúo `50000`, zona urbana | **$89,00** = impuesto $80,00 + servicios administrativos $4,00 + seguridad ciudadana $5,00 |
| Predial, avalúo `31000`, zona rural | **$34,07** |
| Registro, cuantía `55000`, compraventa | **$345,00** |
| Agua, `20` m³, residencial | **$4,80** |

**Decir**: «Usamos 10 ordenanzas públicas de Pangua (predial urbano y rural 2026–2027, seguridad
ciudadana, Registro de la Propiedad, agua potable, construcciones, fraccionamientos, tasas y PDOT).
Donde el texto admite más de una lectura lo dejamos anotado para validarlo con ustedes: son 12
puntos en `docs/normativa-pangua.md`. Nada de esto es una liquidación oficial».

### 4. PANGUA IA · 1 min

**Hacer**: botón verde **PANGUA IA** (abajo a la derecha). Preguntar:
- `¿Cuánto cuesta un certificado de gravámenes?` → USD 10, requisitos, plazo de 5 días, y la fuente (Ord. N.º 152, art. 35 c).
- `¿Qué necesito para un permiso de construcción?` (está como sugerencia).

**Decir**: «El asistente responde solo con información validada y siempre cita la ordenanza. No
toma decisiones ni pide datos personales. Si no sabe, lo dice».

> El asistente orienta pero **no calcula** montos a partir del avalúo. Para una pregunta como «¿cuánto
> pago de predial por 50.000?» responde cómo se compone la carta de pago. El valor exacto se muestra
> con la calculadora (paso 3). Sin clave de API funciona en modo extractivo, que es lo recomendado
> para la demo.

### 5. La ciudadana corrige su trámite · 4 min — *ventana normal*

**Hacer**: «Ingresar» → `ciudadana@demo.pangua.test`.

**Se ve en «Mi Pangua»**:
- 2 trámites. `PAN-2026-000001` (certificado de avalúos y catastros, en revisión) y `PAN-2026-000002` (permiso de construcción, **Observado**, $203,87).
- La notificación «Tu trámite tiene observaciones».
- 2 propiedades y sus obligaciones.

**Hacer**: **Mis pagos** → en el predial 2026 de $89,00 abrir **Ver desglose**.

**Decir**: «La carta de pago muestra cada rubro con su ordenanza: el ciudadano entiende qué paga».

**Hacer**: **Mis trámites** → `PAN-2026-000002`.

**Se ve**:
- La observación del funcionario: *«Adjuntar planos estructurales firmados y corregir el retiro frontal…»*.
- En documentos, el aviso **«Faltan 1 documento(s) obligatorio(s)»**. Los otros 12 ya están adjuntos (son archivos ficticios).

**Hacer**:
1. En la fila **Planos arquitectónicos y estructurales…** pulsar «Subir archivo» y elegir `docs/demo/planos-estructurales-ficticios.pdf`. Se carga al seleccionarlo y el aviso de faltantes desaparece.
2. En «¿Qué corregiste o completaste?» escribir: `Adjunto los planos estructurales firmados y corregí el retiro frontal a 3 m.`
3. **Enviar subsanación**.

**Se ve**: el estado pasa a **En revisión**.

**Decir**: «Antes eran otro viaje a la ventanilla y otra fila. Ahora la corrección llega al
funcionario al instante y queda registrada con fecha y hora».

### 6. El funcionario revisa y pide el pago · 3 min — *ventana privada*

**Hacer**: «Ingresar» → `planificacion@demo.pangua.test`.

**Se ve**: la **Bandeja de expedientes** solo con trámites de Planificación (permisos, IPRUS,
regularizaciones) y sus vencimientos.

**Decir**: «Cada funcionario ve solo lo de su departamento. No es un filtro de pantalla: lo impone
la base de datos, así que aunque alguien manipule la dirección no ve expedientes ajenos».

**Hacer**: abrir `PAN-2026-000002`.

**Se ve**:
- Datos de la solicitud: 120 m², 2 pisos, Arq. Ficticio Demo.
- **Revisión documental**: cada adjunto con «Ver», «Aceptar» y «Observar», incluido el plano recién subido.
- La observación marcada como *subsanada*, con la respuesta de María.
- El **historial** completo de actuaciones.
- Valor del trámite: $203,87.

**Hacer**: abrir un adjunto con «Ver» y pulsar «Aceptar» en uno o dos. Después, **Solicitar pago
(liquidación)**.

**Se ve**: el estado pasa a **Pendiente de pago**.

### 7. La ciudadana paga (simulado) · 1 min — *ventana normal*

**Hacer**: recargar el trámite → **Pagar $203,87** → **Confirmar pago**.

**Se ve**: el **comprobante** `CMP-2026-…` con la leyenda «DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ
LEGAL», medio «Simulador (sin dinero real)» y botón «Descargar PDF con QR».

**Decir**: «Aquí se conectaría la pasarela o el banco que el GAD autorice. El prototipo no pide
tarjetas ni mueve dinero: solo simula la confirmación».

### 8. Aprobación y emisión del permiso · 2 min — *ventana privada*

**Hacer**: recargar el expediente → **Aprobar** (aceptar el cuadro de confirmación del navegador)
→ **Emitir documento y archivar** (aceptar de nuevo).

**Se ve**:
- Estado **Finalizado**.
- En «Documentos emitidos», el «Permiso de construcción vigente» con código `PGD-…` y los botones «Ver PDF» y «Verificación pública».
- El historial: recibido → en revisión → observado → subsanación → pendiente de pago → pago registrado → aprobado → finalizado.

**Decir**: «El botón Aprobar solo aparece con el pago registrado. Cada paso deja rastro con quién y
cuándo. El documento no lleva firma simulada: en producción se integraría la firma electrónica
autorizada».

### 9. Verificación pública del documento · 1 min

**Hacer**: «Verificación pública» (o `/verificar/PGD-…`). Con un celular se puede escanear el QR del PDF.

**Se ve**: «Documento registrado y vigente», el tipo, la fecha y el expediente, **sin datos personales**.

**Decir**: «Un banco, un notario o un vecino pueden comprobar que un permiso es auténtico sin
llamar al municipio. Y si se anula, la verificación lo muestra».

En la ventana de la ciudadana, **Mis documentos** permite descargar el permiso en PDF, y el trámite
finalizado ofrece calificar la atención.

### 10. La vista de la Alcaldía · 3 min — *ventana privada*

**Hacer**: salir → `admin@demo.pangua.test` → **Dashboard ejecutivo**.

**Se ve**:
- Recaudado en el periodo, hoy, en el mes y en el año. Lo de hoy incluye los $203,87 del paso 7.
- Trámites recibidos, aprobados y pendientes, con los vencidos.
- Tiempo promedio de atención, cumplimiento de plazos y satisfacción ciudadana.
- Gráficos por mes, departamento, tipo de servicio y parroquia.
- Los botones «Reporte PDF» y «Expedientes CSV».

**Decir**: «Con datos reales, este tablero diría cada mañana dónde se atrasan los trámites y
cuánto se recauda, sin pedir informes a cada dirección. Los números de hoy son ficticios».

**Separación de funciones (opcional, 1 min)**: la administradora **no** ve Recaudación. Salir →
`finanzas@demo.pangua.test` → **Recaudación**. Aparece el pago del paso 7 con su concepto
(«Permiso de construcción… · PAN-2026-000002») y el contribuyente como «Reservado». Finanzas
concilia con el comprobante y la referencia, sin acceder al expediente ni a los datos personales.

### 11. Opcionales (si hay tiempo o preguntas)

- **Consulta sin cuenta**: en la portada, «Consulta el estado de tu trámite» con `PAN-2026-000001` y `DEMO2026`.
- **Auditoría**: `auditor@demo.pangua.test` → «Auditoría». Muestra, en solo lectura, las acciones del propio recorrido (ingresos, pago, aprobación, emisión) con usuario y hora. Ningún rol puede borrarlas desde la aplicación.
- **Otro municipio**: `ciudadano@demo.valleverde.test` pertenece a un cantón ficticio y no ve nada de Pangua. La plataforma puede servir a varios GAD con datos aislados.
- **Mapa catastral**: Planificación → «Mapa catastral» (polígonos ficticios).

---

## Cierre · 2 min

**Qué es**: un prototipo funcional que muestra el ciclo completo de un trámite municipal en línea,
con seguridad por roles, trazabilidad y documentos verificables, usando la normativa pública de
Pangua como referencia.

**Qué no es**: no es un servicio oficial ni usa datos del GAD. No procesa pagos reales, no emite
documentos válidos y no tiene evaluación legal (por ejemplo, de la LOPDP). Eso se hace en una fase
formal.

**Propuesta de siguientes pasos** (a conversar con el GAD):
1. **Autorización o convenio** que defina alcance, responsables y tratamiento de datos.
2. **Validar con las direcciones** los 12 puntos de interpretación normativa (`docs/normativa-pangua.md`).
3. **Piloto acotado**: certificado de avalúos y catastros y consulta y pago del predial, primero con
   datos de prueba y luego con un grupo pequeño de funcionarios.
4. **Integraciones**: pasarela de pago y firma electrónica autorizadas, y conexión con catastro y
   Registro. Los puntos de conexión ya están separados en el código (`src/server/adapters`).
5. **Evaluación especializada** de protección de datos y seguridad antes de cualquier uso real.

Detalle técnico y costos de referencia: `docs/hoja-de-ruta-produccion.md`, `docs/despliegue.md` y
`docs/costos.md`.

---

## Preguntas probables

| Pregunta | Respuesta sugerida |
|---|---|
| ¿Esto ya está funcionando para los ciudadanos? | No. Es un prototipo con datos ficticios que corre en un computador. Pasar a producción requiere autorización, validación normativa, integraciones y una evaluación de seguridad y datos. |
| ¿Usaron datos del municipio? | No. Personas, predios, avalúos y expedientes son inventados. Solo se usaron ordenanzas publicadas como referencia para requisitos y tasas. |
| ¿Los valores son exactos? | Son referenciales. No aplican descuentos, recargos, intereses ni exenciones. Hay 12 puntos de interpretación por validar con el GAD. |
| ¿Qué pasa con los adultos mayores o quien no tiene internet? | La ventanilla sigue existiendo; la plataforma es un canal más. Atención Ciudadana tiene su propio rol para dar seguimiento a los trámites. La interfaz se diseñó con las pautas de accesibilidad WCAG 2.2 AA (revisadas con pruebas automáticas) y funciona en el celular. |
| ¿Quién ve mis datos? | Solo el titular y los funcionarios del departamento que atiende su trámite. Lo impone la base de datos (seguridad a nivel de fila). La verificación pública no muestra datos personales. |
| ¿Se puede pagar con tarjeta o transferencia? | En la demo el pago es simulado. Para producción se integra la pasarela o el banco que el GAD autorice. |
| ¿Tiene firma electrónica? | No se simulan firmas. Está previsto integrar la firma electrónica autorizada al emitir documentos. |
| ¿Cuánto cuesta? | Ver `docs/costos.md` (referencias de infraestructura). El costo final depende del alcance que se acuerde. |
| ¿Sirve para otros cantones? | Sí. Es multi-municipio, con datos aislados por cantón (ver el caso Valle Verde). |

## Si algo falla durante la demo

| Síntoma | Qué hacer |
|---|---|
| `PAN-2026-000002` no está «Observado» | La base ya se usó: detén el servidor, `npm run db:reset`, `npm run dev`. |
| «Demasiados intentos» al ingresar | Límite de seguridad (5 por cuenta en 15 min). Espera o reinicia `npm run dev`. |
| No aparece «Aprobar» | Primero debe estar el pago registrado (paso 7) y hay que recargar la página. |
| El mapa del dashboard sale en blanco | No hay internet: usa «Ver datos en tabla». |
| Un clic en Aprobar o Emitir no hace nada | El navegador pide confirmar con un cuadro de diálogo: acéptalo. |

## Después de la demo

Ejecuta `npm run db:reset` para dejar todo listo para la próxima presentación. No subas a la
plataforma documentos ni datos de personas reales.
