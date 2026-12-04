# Normativa de Pangua usada como referencia

> Estado: **referencia para el prototipo**. Las ordenanzas son documentos públicos del GAD Municipal de
> Pangua. Los resúmenes y cálculos de este documento son una interpretación técnica de HabitatCapital
> que el GAD no ha validado. La plataforma sigue siendo un prototipo sin validez legal: no emite
> liquidaciones oficiales y no reemplaza el texto de las ordenanzas.

## Fuentes incorporadas (diciembre de 2026)

Copias en `docs/normativa/fuentes/`:

| Código | Ordenanza | Sanción | Archivo | Lectura |
|---|---|---|---|---|
| ORD-11 | N.º 11, sustitutiva de tasas por servicios técnicos y administrativos | 17-oct-2024 | `ordenanza-tasas-servicios-administrativos.pdf` | Escaneada, sin texto. Se leyó con OCR de Windows y las tablas de las págs. 8–10 se comprobaron contra la imagen. |
| ORD-26 | N.º 26, integral que regula y controla las edificaciones y construcciones | 11-nov-2025 | `ordenanza-construcciones.pdf` | Texto extraído con pdf.js. |
| ORD-FRAC | Sustitutiva de fraccionamientos, urbanizaciones, lotizaciones, reestructuraciones e integración de lotes | 11-nov-2025 | `ordenanza-fraccionamientos.pdf` | Texto extraído con pdf.js. |

Pendientes, porque no están en este equipo: PDOT/PUGS 2023–2027 (zonificación por polígono), N.º 152 del
Registro de la Propiedad, agua potable (art. 49) y las demás ordenanzas del proyecto de claude.ai
«asistente de oficina moraspungo».

## SBU de referencia

Las tasas están en % del Salario Básico Unificado. El prototipo usa **USD 482 (2026)**, definido en
`SBU_REFERENCIAL` (`src/server/db/normativa-pangua.ts`). **Hay que actualizarlo cada año** con el acuerdo
ministerial vigente y volver a sembrar la base o ajustar las tasas desde el panel.

## Cómo se modelan las tasas (migración 0009)

`tasa = monto fijo + valor_unitario × campo numérico del formulario`. Además, una tasa solo aplica si
su `zona` (urbana/rural) coincide con la del predio. El servidor recalcula el valor con
`app.calcular_monto_tramite()` mientras el expediente está en borrador; el ciudadano nunca lo fija. Los
valores no numéricos, negativos o en notación científica cuentan como 0.

## Trámites ajustados (solo municipio Pangua)

### Permiso de construcción — obra mayor (más de 40 m²) · `permiso-construccion`
- **Base:** ORD-26 arts. 11–13 (licencia), 27 (vigencia de 1 año), 21–23 (renovación al 50 %), 31–34 (garantía); ORD-11 arts. 11–12.
- **Requisitos (13 obligatorios + 2 «si aplica»):** cédula y certificado de votación; certificado de no adeudar; IPRUS; escritura inscrita; certificado de gravámenes; pago del predial; planos arquitectónicos y estructurales georreferenciados; memoria técnica; estudio de suelos; certificado de no estar en zona de riesgo; factibilidad de servicios; cronograma; formulario INEC. Si aplican: licencia ambiental y planos contra incendios.
- **Tasas:** formulario único USD 3 + formulario de planos y permiso USD 10 + planos arquitectónicos 0,13 % SBU/m² + planos estructurales 0,07 % SBU/m² + permiso de construcción mayor 0,13 % SBU/m².
  - Ejemplo de 120 m²: 3 + 10 + 75,19 + 40,49 + 75,19 = **USD 203,87**.
- **No se cobra en la plataforma:** la garantía del 2,5 % del valor de la obra (art. 33). Es un depósito, no una tasa; se describe en la ficha del trámite.

### Permiso de obra menor (hasta 40 m²) · `permiso-remodelacion` (antes «próximamente», ahora en línea)
- **Base:** ORD-26 arts. 5–10; ORD-11 art. 12 c) 3.
- **Alcance:** edificación nueva o ampliación de hasta 40 m² (una sola vez), cerramientos, reparaciones sin cambio de uso, demoliciones y mantenimiento. Vigencia de 180 días.
- **Tasas:** formulario único USD 3 + formulario de trabajos varios USD 3 + 3 % SBU (USD 14,46).

### IPRUS (línea de fábrica) · `informe-regulacion-urbana`
- **Base:** ORD-26 arts. 35–39; ORD-11 art. 12 c) 4.
- **Tasas:** formulario USD 3 + 10 % SBU en predio urbano (USD 48,20) u 8 % en rural (USD 38,56).
- **Vigencia:** 1 año calendario.

### Fraccionamiento, subdivisión o partición · `fraccionamiento` (antes «próximamente», ahora en línea)
- **Base:** ORD-FRAC arts. 9–11, 34–37, 44–49, 51 y 53; ORD-11 art. 12 c) 8.
- **Tasas:** formularios USD 3 + USD 3; por lote, 12 % SBU en zona urbana (USD 57,84) u 8 % en rural (USD 38,56).
  - Ejemplo de 4 lotes urbanos: **USD 237,36**.
- **Áreas mínimas:**
  - Subdivisión urbana: según el PUGS (80, 150 o 240 m²).
  - Fraccionamiento rural: 500 m² y 15 m de frente.
  - Subdivisión y lotización rural: 200 m² y 10 m de frente.
  - Fraccionamiento agrícola: 2.500 m².
  - Partición: urbana 60 m², rural 80 m², agrícola 800 m².

### Unificación de lotes · `unificacion-lotes` (sigue «próximamente»: requiere resolución del Concejo)
- **Base:** ORD-FRAC arts. 60–63. **Tasa:** 15 % SBU por lote integrado.

### Aprobación de planos · `aprobacion-planos` (sigue «próximamente»)
- Planos modificatorios 0,04 % SBU/m² y ampliatorios 0,10 % SBU/m².

### Nuevos (informativos)
- **Registro profesional municipal** · `registro-profesional`: ORD-26 arts. 40–43, ORD-FRAC arts. 65–67. Tasa 10 % SBU; vigencia de 1 año; emisión en 8 días.
- **Permiso de habitabilidad** · `permiso-habitabilidad`: ORD-26 arts. 28–30 y 34.

## PANGUA IA

Cada trámite ajustado cita su ordenanza como fuente. Además se añadieron 8 fragmentos validados
(`CONOCIMIENTO_PANGUA`):
- licencia menor o mayor;
- garantía;
- áreas mínimas;
- urbanizaciones y áreas verdes (15 %);
- vigencia del IPRUS;
- multas por construir sin licencia (ORD-26 art. 58, tabla 4);
- exenciones (ORD-11 art. 13);
- mediciones topográficas.

## Puntos que debe confirmar el GAD

1. **Umbral de obra menor:** ORD-11 (2024) dice «U50/R80 m²»; ORD-26 (2025) dice 40 m². Se usa 40 m², la norma más reciente.
2. **Suma de conceptos en la obra mayor:** ORD-11 art. 12 c) cobra por separado la aprobación de planos (num. 1) y el permiso de construcción mayor (num. 2). El prototipo cobra ambos; falta confirmar la práctica del GAD.
3. **Planos estructurales:** ORD-26 los exige con 2 o más pisos o con 400 m² o más en planta baja. El prototipo los cobra siempre en la obra mayor.
4. **Exenciones y descuentos** (50 % para adultos mayores y personas con discapacidad, bono de desarrollo humano): no se aplican automáticamente.
5. **Mínimos de lote urbanos** por polígono del PUGS: requieren los mapas del PUGS.
6. **Erratas en ORD-26:** dice «Panga» en lugar de «Pangua» y tiene un texto pendiente («poner nombre completo», art. 21). No afectan al prototipo.

## Datos personales

Las ordenanzas solo contienen nombres de autoridades firmantes, que **no** se reproducen en la
plataforma. En la carpeta de origen (`OneDrive\…\HABITAT CAPITAL MORASPUNGO`) hay documentos personales
reales (cédulas, escrituras, certificados): **no se copiaron ni se usaron**.
