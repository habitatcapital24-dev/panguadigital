# Manual administrativo — Panel municipal

> Prototipo demostrativo con datos ficticios. Las decisiones que se registren no tienen efectos jurídicos.

## 1. Acceso y roles
Los funcionarios ingresan por **Ingresar** con su cuenta institucional y llegan al **Panel municipal**.
El menú muestra solo las secciones que su rol permite; la base de datos aplica las mismas reglas aunque
se intente acceder por otra vía.

| Rol | Puede | No puede |
|---|---|---|
| Administrador general | Ver todos los expedientes, asignar, gestionar cuentas y roles, configurar, ver reportes | Resolver trámites ni emitir documentos |
| Dirección administrativa | Ver todos, asignar, reportes y exportaciones | Resolver trámites |
| Finanzas | Recaudación, conciliar pagos, ajustar tasas, expedientes de su departamento | Aprobar trámites |
| Catastro | Predios y mapa catastral, revisar/observar/aprobar trámites catastrales, emitir | Aprobar permisos de construcción |
| Registro de la Propiedad | Trámites registrales, consulta registral (simulada), emitir | Trámites de otros departamentos |
| Planificación y urbanismo | Único rol que aprueba o niega permisos de construcción | Trámites de otros departamentos |
| Desarrollo productivo | Patentes, ventanilla de inversiones | — |
| Atención ciudadana | Ver todos, asignar, simulador de notificaciones | Resolver trámites |
| Auditor | Solo lectura: auditoría, expedientes, reportes | Modificar nada |
| Administrador tecnológico | Cuentas, configuración, notificaciones | Ver el contenido de los expedientes |

**Separación de funciones:** nadie resuelve un trámite propio, nadie modifica su propia cuenta o roles, y
los permisos de decisión no se combinan con auditoría.

## 2. Bandeja de expedientes
- Muestra los expedientes de tu competencia (asignados a ti, de tu departamento o todos, según el rol).
- Filtra por estado, trámite, asignación o número. Los vencidos aparecen primero, en rojo.
- La tarjeta **Avisos** muestra alertas para ti (p. ej. plazos vencidos).

## 3. Tramitar un expediente
1. **Tomar en revisión:** el expediente pasa a *En revisión* y queda asignado a ti.
2. **Revisión documental:** abre cada archivo (**Ver**/**Descargar**) y márcalo **Aceptar** u **Observar**.
3. **Registrar observación:** describe qué debe corregir el ciudadano. Se le notifica y el expediente pasa a
   *Observado*. Cuando subsana, vuelve a *En revisión* con su respuesta visible.
4. **Solicitar pago (liquidación):** si el trámite tiene valor. Sin pago registrado el botón *Aprobar* no
   aparece (y la base de datos lo impide).
5. **Aprobar** o **Negar (resolución motivada)**: la negativa exige motivación.
6. **Emitir documento y archivar:** genera el PDF demostrativo con código QR (permiso, certificado o
   resolución) y finaliza el expediente. Se notifica al ciudadano.
7. **Anular documento:** si hubo un error, con motivo obligatorio; la verificación pública lo mostrará anulado.

**Asignar:** Dirección, Administración y Atención pueden asignar un expediente a otro funcionario activo.

## 4. Otras secciones
- **Dashboard ejecutivo** (reportes): recaudación diaria/mensual/anual, trámites, tiempos, cumplimiento de
  plazos, satisfacción, parroquias, departamentos y servicios. Filtros por fecha, departamento, parroquia y
  tipo de servicio. Exporta **Reporte PDF** y **Expedientes CSV**.
- **Recaudación** (Finanzas): pagos por conciliar y conciliación.
- **Mapa catastral** (Catastro): capas de uso de suelo, trámites activos, impuestos (Finanzas) y cabeceras;
  búsqueda por clave catastral.
- **Usuarios y roles**: asignar/retirar roles y suspender/reactivar cuentas (efecto inmediato).
- **Configuración**: por trámite, plazo, modalidad (en línea / informativo / próximamente), activo, tasas y
  requisitos (documento u dato, obligatorio u opcional). Cada cambio queda auditado con su valor anterior.
- **Notificaciones**: cola de correo y WhatsApp (simulados), **Procesar cola** y **Generar recordatorios**.
- **Auditoría** (Auditor): todas las acciones, filtrables y exportables a CSV. Nadie puede editarla ni borrarla.

## 5. Buenas prácticas
- Motiva siempre observaciones y negativas en lenguaje claro: el ciudadano las lee tal cual.
- No compartas tu cuenta; cada acción queda a tu nombre en la auditoría.
- Cierra sesión al terminar en equipos compartidos.
