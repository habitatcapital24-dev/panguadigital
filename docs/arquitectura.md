# Arquitectura de PANGUA DIGITAL

> Prototipo demostrativo. Decisiones detalladas en [DECISIONS.md](../DECISIONS.md).

## 1. Vista de componentes

```mermaid
flowchart TB
  subgraph Navegador["Navegador (móvil o escritorio)"]
    C[Portal público y Mi Pangua]
    F[Panel municipal]
    IA[Widget PANGUA IA]
  end

  subgraph Next["Next.js 15 (App Router) — un proceso Node"]
    MW[Middleware edge<br/>verifica JWT]
    RSC[Server Components<br/>consultas con withSession]
    SA[Server Actions<br/>validación Zod + permisos]
    API[Rutas API<br/>documentos · PDF · reportes · cron · asistente]
    subgraph Adaptadores
      ALM[Almacenamiento privado]
      PAG[Pagos — simulador]
      NOT[Correo / WhatsApp — simuladores]
      FIR[Firma electrónica — sin firma]
      REG[Registro de la Propiedad — simulador]
      PIA[ProveedorIA — opcional Claude]
    end
  end

  subgraph BD["PostgreSQL (PGlite local · Supabase en producción)"]
    RLS[Políticas RLS por usuario y municipio]
    FN[Funciones security definer<br/>motor de estados · pagos · emisión · indicadores]
    TR[Triggers de integridad y auditoría]
  end

  C & F & IA --> MW --> RSC & SA & API
  RSC & SA & API -->|SET ROLE authenticated<br/>+ request.jwt.claims| RLS
  RLS --- FN --- TR
  SA --> ALM & PAG
  API --> ALM & PIA
  NOT -.cola mensajes_salientes.-> BD
  PIA -.solo fragmentos públicos.-> EXT[(API de IA externa)]
```

**Principio central:** la base de datos es la última línea de defensa. Cada consulta de un usuario se ejecuta
con su identidad (rol `authenticated` + claims), de modo que las políticas RLS y las funciones de negocio
deciden qué puede ver y hacer, aunque la interfaz tuviera un error.

## 2. Flujo de una acción protegida

```mermaid
sequenceDiagram
  actor U as Funcionario
  participant N as Navegador
  participant M as Middleware
  participant S as Server Action
  participant D as PostgreSQL
  U->>N: "Aprobar"
  N->>M: POST (cookie httpOnly + origen)
  M->>M: verifica firma y vigencia del JWT
  M->>S: continúa
  S->>D: revalida cuenta activa, roles y revocación
  S->>S: tienePermiso(rol, permiso)
  S->>D: BEGIN; SET LOCAL ROLE authenticated; claims
  S->>D: select app.cambiar_estado(id, 'aprobado', motivo)
  D->>D: regla de transición · permiso · competencia · conflicto de interés · pago previo
  D->>D: evento + auditoría + notificación (+ cola de correo/WhatsApp)
  D-->>S: COMMIT
  S-->>N: estado actualizado
```

## 3. Ciclo de vida de un expediente

```mermaid
stateDiagram-v2
  [*] --> borrador
  borrador --> recibido: ciudadano envía (campos y documentos completos)
  recibido --> en_revision: funcionario toma
  en_revision --> observado: observación motivada
  observado --> pendiente_subsanacion: plazo de subsanación
  observado --> en_revision: ciudadano subsana
  pendiente_subsanacion --> en_revision: ciudadano subsana
  en_revision --> pendiente_pago: liquidación
  pendiente_pago --> en_revision: pago registrado (sistema)
  en_revision --> aprobado: permiso específico + pago previo
  en_revision --> rechazado: motivación obligatoria
  observado --> rechazado
  aprobado --> finalizado: emisión del documento
  rechazado --> finalizado: emisión de la resolución
  finalizado --> [*]
```

Las transiciones viven en la tabla `transiciones` (por municipio y, opcionalmente, por tipo de trámite):
agregar o cambiar un flujo es configuración, no código.

## 4. Modelo de datos (núcleo)

```mermaid
erDiagram
  municipios ||--o{ usuarios : tiene
  municipios ||--o{ tipos_tramite : configura
  usuarios ||--o| perfiles_ciudadanos : "si es ciudadano"
  usuarios ||--o| funcionarios : "si es funcionario"
  usuarios ||--o{ usuario_roles : asigna
  roles ||--o{ rol_permisos : otorga
  catalogo_servicios ||--o{ tipos_tramite : agrupa
  tipos_tramite ||--o{ requisitos : exige
  tipos_tramite ||--o{ formularios : define
  tipos_tramite ||--o{ tasas : cobra
  tipos_tramite ||--o{ expedientes : instancia
  usuarios ||--o{ expedientes : solicita
  predios ||--o{ expedientes : refiere
  predios ||--o{ titularidades : pertenece
  predios ||--o{ avaluos : valora
  expedientes ||--o{ expediente_eventos : registra
  expedientes ||--o{ documentos : adjunta
  expedientes ||--o{ observaciones : recibe
  expedientes ||--o{ pagos : liquida
  pagos ||--|| comprobantes : emite
  expedientes ||--o{ certificados : produce
  notificaciones ||--o{ mensajes_salientes : despacha
```

40 tablas en total (ver `supabase/migrations/`). Todas las tablas de negocio llevan `municipio_id`.

## 5. Multi-tenant

- El municipio de cada usuario se resuelve **desde la base** (`app.municipio_actual()`), no desde el token.
- Catálogos, parroquias, departamentos, trámites, tasas y textos son configuración por municipio; el seed
  incluye un segundo municipio ficticio ("Valle Verde") para probar el aislamiento.
- El municipio del portal público se resuelve por dominio (`municipios.dominio`) o `DEFAULT_TENANT_SLUG`.

## 6. Adaptadores e integraciones

| Interfaz | Implementación en el prototipo | Integración futura |
|---|---|---|
| `Almacenamiento` | Carpeta privada `.data/archivos` | Supabase Storage (bucket privado) |
| `ProveedorPagos` | Simulador (sin dinero) | Pasarela o entidad financiera autorizada + webhook |
| `CanalSaliente` | Simuladores de correo y WhatsApp | Proveedor transaccional / WhatsApp Business |
| `ProveedorFirma` | Sin firma (declarado en el PDF) | Proveedor acreditado de firma electrónica (PAdES) |
| `RegistroPropiedad` | Simulador con datos ficticios | Mecanismo que autorice el Registro |
| `ProveedorIA` | Ninguno (extractivo) o Claude por entorno | Otros proveedores con la misma interfaz |
