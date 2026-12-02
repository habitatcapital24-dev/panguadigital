# Auditoría de accesibilidad (Fase 5)

Objetivo: WCAG 2.2 nivel AA "en la medida aplicable". Esta auditoría es **automática** más algunas
comprobaciones de teclado; no sustituye una revisión manual con personas usuarias de tecnologías de apoyo.

## Método
- `@axe-core/playwright` con las reglas `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, sobre el
  **build de producción** (`e2e/accesibilidad.spec.ts`). Se excluyen solo las teselas de OpenStreetMap
  (contenido de terceros).
- Páginas auditadas (25): portada, servicios, módulo, ficha de trámite, búsqueda, consulta pública,
  ingresar, registro, verificación, privacidad; Mi Pangua (resumen, trámites, detalle con subsanación,
  propiedades con mapa, pagos, documentos, notificaciones, actividad, perfil); panel (bandeja, expediente,
  dashboard, usuarios, mapa catastral, configuración, notificaciones).
- Teclado: el primer Tab enfoca "Saltar al contenido", funciona, y el siguiente foco muestra un anillo visible.
- Móvil (Pixel 7): sin desplazamiento horizontal en portada, menú, Mi Pangua; objetivos táctiles ≥ 24 px.

## Resultados (2026-12-02)
**0 violaciones** en las 25 páginas tras las correcciones. Hallazgos corregidos en esta fase:

| Regla | Dónde | Problema | Corrección |
|---|---|---|---|
| `definition-list`, `dlitem` (serio) | Ficha de trámite | `<dt>/<dd>` anidados en un `<div>` extra dentro de `<dl>` | Cada grupo es `div > dt + dd`; el ícono pasa dentro del `<dt>` |
| `label-content-name-mismatch` (serio) | Botón "Salir" (todas las páginas con sesión) | Nombre accesible "Cerrar sesión de …" no contenía el texto visible "Salir" (afecta a control por voz) | `aria-label="Salir (cerrar sesión de …)"` |

## Prácticas aplicadas en el diseño
- Contraste: textos sobre blanco con `#0F172A` / `#475569`; paletas de gráficos validadas (≥ 3:1 y separación para daltonismo).
- Identidad nunca solo por color: estados con etiqueta textual, leyendas y tablas de datos bajo cada gráfico y mapa.
- Formularios: etiquetas asociadas, errores con `role="alert"` y `aria-describedby`, validación en español.
- Diálogo de pago con `<dialog>` nativo (foco atrapado y Escape); menú móvil y asistente con `aria-expanded`.
- `prefers-reduced-motion` respetado; sin fuentes externas; `lang="es-EC"`.

## Pendiente (revisión manual)
- Lector de pantalla (NVDA en Windows, TalkBack en Android) en los flujos completos.
- Zoom al 200 % y modo de alto contraste de Windows.
- Lectura del mapa con teclado (Leaflet) más allá de la tabla equivalente provista.
