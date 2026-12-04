# Normativa de Pangua usada como referencia

> Estado: **referencia para el prototipo**. Las ordenanzas son documentos públicos del GAD Municipal de
> Pangua. Los resúmenes y cálculos de este documento son una interpretación técnica de HabitatCapital
> que el GAD no ha validado. La plataforma sigue siendo un prototipo sin validez legal: no emite
> liquidaciones oficiales y no reemplaza el texto de las ordenanzas.

## Fuentes incorporadas (diciembre de 2026, en dos entregas)

Copias en `docs/normativa/fuentes/`:

| Código | Ordenanza | Sanción | Archivo | Lectura |
|---|---|---|---|---|
| ORD-11 | N.º 11, sustitutiva de tasas por servicios técnicos y administrativos | 17-oct-2024 | `ordenanza-tasas-servicios-administrativos.pdf` | Escaneada, sin texto. Se leyó con OCR de Windows y las tablas de las págs. 8–10 se comprobaron contra la imagen. |
| ORD-26 | N.º 26, integral que regula y controla las edificaciones y construcciones | 11-nov-2025 | `ordenanza-construcciones.pdf` | Texto extraído con pdf.js. |
| ORD-FRAC | N.º 25, sustitutiva de fraccionamientos, urbanizaciones, lotizaciones, reestructuraciones e integración de lotes | 11-nov-2025 | `ordenanza-fraccionamientos.pdf` | Texto extraído con pdf.js. |
| ORD-31 | N.º 31, impuesto predial urbano, bienio 2026–2027 | 17-dic-2025 | `ordenanza-predial-urbano-2026-2027.pdf` | Texto extraído con pdf.js. |
| ORD-30 | N.º 30, zonas homogéneas, valoración e impuesto predial rural, bienio 2026–2027 | 17-dic-2025 | `ordenanza-predial-rural-2026-2027.pdf` | Texto extraído con pdf.js. |
| ORD-33 | N.º 33, reformatoria de la N.º 30 (matriz de valor del suelo rural) | mar-2026 | `ordenanza-reformatoria-rural-2026.pdf` | Solo cambia valores del suelo; no afecta al cálculo del prototipo. |
| ORD-20 | N.º 20, tasa anual de seguridad ciudadana | 12-ago-2025 | `ordenanza-tasa-seguridad-ciudadana.pdf` | Texto extraído con pdf.js. |
| ORD-13 | N.º 13, reforma del art. 49 (pliego tarifario de agua potable) | 20-mar-2025 | `ordenanza-agua-potable-art-49.pdf` | Texto extraído con pdf.js. |
| ORD-152 | N.º 152, Registro de la Propiedad y Mercantil | 24-nov-2021 | `ordenanza-registro-propiedad.pdf` | Escaneada. OCR de Windows; tablas de las págs. 9–10 comprobadas contra la imagen. |
| ORD-14 | N.º 14, actualización del PDOT 2023–2027 y del PUGS 2020–2032 | 28-mar-2025 | `ordenanza-pdot-pugs-2023-2027.pdf` | Solo la ordenanza de aprobación: **faltan los anexos** (79 mapas, 242 tablas). |

Las 10 ordenanzas recibidas de la carpeta `PLATAFORMA PANGUA` incluyen 3 idénticas a las ya incorporadas
(construcciones, fraccionamientos y tasas; se comprobó con SHA-256).

Pendientes: los anexos del PUGS (polígonos, lote mínimo, COS y alturas por zona) y la ordenanza
sustitutiva de agua potable de 2024 (solo se tiene la reforma de su art. 49).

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

### Impuesto predial 2026 (cálculo en `src/lib/calculos-pangua.ts`)
- **Urbano (ORD-31 arts. 18 y 20):** 1,60 por mil del avalúo + USD 4 de servicios administrativos.
- **Rural (ORD-30 arts. 18 y 19):**
  - Alícuota por tramo de avalúo, aplicada a todo el avalúo: hasta USD 7.050 exento; hasta USD 300.000, 0,72 por mil; hasta USD 600.000, 0,77 por mil; más, 1,40 por mil.
  - Se suman USD 4 de servicios administrativos, el 0,15 por mil para bomberos y USD 2 de mantenimiento catastral (avalúo hasta 15 RBU).
- **Tasa de seguridad ciudadana (ORD-20 art. 8):** 1 por 10.000 del avalúo en todos los predios, sin descuentos.
- **Ejemplos:**
  - Urbano de USD 50.000: 80 + 4 + 5 = **USD 89**.
  - Rural de USD 31.000: 22,32 + 4 + 4,65 + 3,10 = **USD 34,07**.
- **En la plataforma:**
  - La siembra calcula así la obligación 2026 de los predios de Pangua y guarda el desglose (migración 0010: `detalle`, `base_legal`).
  - El ciudadano ve el desglose en «Mis pagos» y en la ficha del predio.
  - 2025 y Valle Verde siguen con el valor demostrativo.
- **Pronto pago:**
  - Urbano: descuento del 10 % al 1 % entre enero y junio (art. 28). La calculadora lo muestra; el pago simulado no lo aplica.
  - Rural: dos dividendos (art. 33).

### Registro de la Propiedad (ORD-152)
- **Inscripción con cuantía (art. 33):** tasa de la fracción básica + % de la fracción excedente × (cuantía − límite inferior).
  - Tabla 1: de USD 0 a 200.000, de USD 80 a 1.745, con un excedente del 0,50 % al 1,40 %.
  - Tabla 2: de USD 200.000 en adelante.
  - La continuidad entre tramos confirma la fórmula: por ejemplo, 80 + 0,50 % × 10.000 = 130, que es la base del tramo siguiente.
- **Hipotecas:** USD 80 + 0,50 % del excedente sobre USD 10.000, con máximo de USD 5.000.
- **Valores fijos:** certificados USD 10, búsqueda USD 8, posesión efectiva USD 60, propiedad horizontal USD 100, entre otros.
- **Art. 46:** a los aranceles del Registro no se suman tasas administrativas.
- **Cambios en el catálogo:**
  - Los certificados de gravámenes e historial de dominio citan la ordenanza.
  - Se añadió el trámite informativo «Certificado de poseer o no poseer bienes».

### Agua potable (ORD-13)
- Tarifa mínima hasta 15 m³: USD 3,00 residencial y pública, 4,25 comercial y 7,30 industrial.
- Excedente por rangos: 16–25, 26–35, 36–45 y más de 45 m³.
- Trámite informativo «Tarifas de agua potable» y calculadora.

### Patente municipal
- Se añade la tasa de seguridad de 1 por mil del patrimonio (ORD-20 art. 11), con un campo nuevo en el formulario.
- El valor de la patente sigue siendo demostrativo: la ordenanza de patentes no está disponible.

### Certificado de avalúos y catastros
- Requisitos y plazo de 8 días laborables según ORD-31 art. 36.

### Calculadora pública
- `/normativa/calculadora`: predial (avalúo y zona), arancel de inscripción o hipoteca (cuantía) y agua (m³ y categoría).
- Formularios GET sin JavaScript, solo para Pangua.

## PANGUA IA

Cada trámite ajustado cita su ordenanza como fuente. Además se añadieron 16 fragmentos validados
(`CONOCIMIENTO_PANGUA`). Los 8 primeros:
- licencia menor o mayor;
- garantía;
- áreas mínimas;
- urbanizaciones y áreas verdes (15 %);
- vigencia del IPRUS;
- multas por construir sin licencia (ORD-26 art. 58, tabla 4);
- exenciones (ORD-11 art. 13);
- mediciones topográficas.

Los 8 añadidos en la segunda incorporación:
- predial urbano;
- predial rural;
- exenciones del predial;
- tasa de seguridad;
- aranceles del Registro;
- catastrar tras comprar;
- agua potable;
- PDOT/PUGS.

## Puntos que debe confirmar el GAD

1. **Umbral de obra menor:** ORD-11 (2024) dice «U50/R80 m²»; ORD-26 (2025) dice 40 m². Se usa 40 m², la norma más reciente.
2. **Suma de conceptos en la obra mayor:** ORD-11 art. 12 c) cobra por separado la aprobación de planos (num. 1) y el permiso de construcción mayor (num. 2). El prototipo cobra ambos; falta confirmar la práctica del GAD.
3. **Planos estructurales:** ORD-26 los exige con 2 o más pisos o con 400 m² o más en planta baja. El prototipo los cobra siempre en la obra mayor.
4. **Exenciones y descuentos** (50 % para adultos mayores y personas con discapacidad, bono de desarrollo humano): no se aplican automáticamente.
5. **Mínimos de lote urbanos** por polígono del PUGS: requieren los mapas del PUGS.
6. **Erratas en ORD-26:** dice «Panga» en lugar de «Pangua» y tiene un texto pendiente («poner nombre completo», art. 21). No afectan al prototipo.
7. **Tabla del predial rural:** la columna «fracción excedente» (0,75 y 1,05) no se explica en el texto. Se aplica la alícuota del tramo a todo el avalúo (art. 18: «aplicando una alícuota al avalúo total»).
8. **Umbral de 15 RBU en el predial rural:** la tabla usa USD 7.050 (15 × 470, el SBU de 2025), aunque el art. 23 de la urbana pide usar la RBU vigente del primer año del bienio. Se respeta la tabla publicada.
9. **Recargos y mora:** el predial urbano cobra el «recargo de ley» desde julio sin fijar el valor. No se calculan ni ese recargo, ni el de solares no edificados (COOTAD arts. 507–508), ni el interés de mora.
10. **Registro de la Propiedad:** la tabla 2 salta de USD 3.000.000 a 3.200.000,01 (se usa la categoría 10 en ese tramo). Además, sus bases no siempre son continuas: 2.185 + 0,15 % × 300.000 = 2.635, pero la categoría siguiente empieza en 2.335. Se usan los valores publicados.
11. **Agua potable:** el texto dice que el excedente se cobra «de acuerdo al rango de consumo». El prototipo lo cobra de forma escalonada; falta confirmar si el GAD cobra todo el excedente al precio del rango final. La planilla no incluye alcantarillado.
12. **Tasa de seguridad en la patente:** la exención por doble tributación (art. 12: se paga solo la tasa mayor si el local está en un predio propio) no se aplica automáticamente.

## Datos personales

Las ordenanzas solo contienen nombres de autoridades firmantes, que **no** se reproducen en la
plataforma. En la carpeta de origen (`OneDrive\…\HABITAT CAPITAL MORASPUNGO`) hay documentos personales
reales (cédulas, escrituras, certificados): **no se copiaron ni se usaron**.
