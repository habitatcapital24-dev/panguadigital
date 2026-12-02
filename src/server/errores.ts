/** Traduce errores de la base de datos a mensajes comprensibles, sin filtrar detalles internos. */
const MENSAJES: [RegExp, string | ((m: RegExpMatchArray) => string)][] = [
  [/campos_obligatorios_faltantes: (.+)/, (m) => `Completa los campos obligatorios: ${m[1]}.`],
  [/documentos_obligatorios_faltantes: (.+)/, (m) => `Faltan documentos obligatorios: ${m[1]}.`],
  [/predio_no_autorizado/, "Ese predio no está asociado a tu cuenta."],
  [/requisito_no_corresponde/, "El documento no corresponde a un requisito de este trámite."],
  [/solo_borradores/, "Esta solicitud ya fue enviada."],
  [/no_requiere_subsanacion/, "Este trámite no tiene observaciones pendientes."],
  [/respuesta_invalida/, "Describe lo que corregiste (mínimo 10 caracteres)."],
  [/no_esta_pendiente_de_pago/, "Este trámite no tiene un pago pendiente."],
  [/pago_ya_registrado/, "El pago ya fue registrado."],
  [/obligacion_no_pendiente/, "Esta obligación ya fue pagada."],
  [/expediente_no_encontrado|obligacion_no_encontrada/, "No encontramos el registro o no tienes acceso."],
  [/transicion_no_permitida/, "Esta acción no está permitida en el estado actual del trámite."],
  [/pago_requerido_para_aprobar/, "Este trámite tiene un valor pendiente: solicita el pago antes de aprobar."],
  [/conflicto_de_interes/, "No puedes resolver un trámite en el que eres solicitante."],
  [/observacion_invalida/, "La observación debe tener entre 10 y 4000 caracteres."],
  [/expediente_no_observable/, "Solo se pueden observar expedientes en revisión u observados."],
  [/expediente_no_editable/, "El expediente ya no admite revisión documental."],
  [/expediente_sin_decision/, "El expediente debe estar aprobado o negado para emitir el documento."],
  [/documento_ya_emitido/, "Ya existe un documento vigente para este expediente."],
  [/motivacion_requerida/, "La decisión debe estar motivada (mínimo 10 caracteres)."],
  [/no_puede_modificarse_a_si_mismo/, "Por separación de funciones, no puedes modificar tu propia cuenta o roles."],
  [/rol_invalido/, "Ese rol no puede asignarse a esta cuenta."],
  [/pago_no_conciliable/, "El pago ya estaba conciliado o no existe."],
  [/funcionario_invalido/, "El funcionario seleccionado no está activo en este municipio."],
  [/usuario_no_encontrado/, "No encontramos esa cuenta."],
  [/row-level security|permission denied|no_autorizado/, "No tienes permiso para realizar esta acción."],
];

export function mensajeError(e: unknown): string {
  const texto = e instanceof Error ? e.message : String(e);
  for (const [patron, msg] of MENSAJES) {
    const m = texto.match(patron);
    if (m) return typeof msg === "function" ? msg(m) : msg;
  }
  console.error("[pangua] error no mapeado:", texto);
  return "Ocurrió un error inesperado. Intenta nuevamente.";
}
