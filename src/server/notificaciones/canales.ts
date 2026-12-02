/**
 * Canales de salida de notificaciones.
 *
 * PROTOTIPO: solo existen SIMULADORES. Ningún mensaje sale del servidor; se valida el destino,
 * se registra el resultado y se muestra en el "Simulador de notificaciones" del panel.
 *
 * Integración futura (requiere autorización expresa, convenio y consentimiento del ciudadano):
 *  - Correo: proveedor transaccional con dominio verificado del GAD (SPF/DKIM/DMARC).
 *  - WhatsApp: WhatsApp Business Platform mediante un proveedor autorizado, con plantillas
 *    aprobadas por Meta y opt-in explícito del ciudadano.
 */
export type MensajeSaliente = { id: string; canal: "correo" | "whatsapp"; destino: string; asunto: string | null; cuerpo: string };
export type ResultadoEnvio = { ok: true; idProveedor: string } | { ok: false; error: string; definitivo: boolean };

export interface CanalSaliente {
  readonly canal: MensajeSaliente["canal"];
  readonly proveedor: string;
  readonly simulado: boolean;
  enviar(m: MensajeSaliente): Promise<ResultadoEnvio>;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
/** Teléfonos de Ecuador: móvil 09XXXXXXXX o +5939XXXXXXXX (espacios permitidos). */
export function normalizarTelefonoEC(t: string): string | null {
  const d = t.replace(/[\s-]/g, "");
  if (/^09\d{8}$/.test(d)) return `+593${d.slice(1)}`;
  if (/^\+5939\d{8}$/.test(d)) return d;
  return null;
}

const idSimulado = (prefijo: string) => `${prefijo}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`.toUpperCase();

export class SimuladorCorreo implements CanalSaliente {
  readonly canal = "correo" as const;
  readonly proveedor = "simulador-correo";
  readonly simulado = true;
  async enviar(m: MensajeSaliente): Promise<ResultadoEnvio> {
    if (!EMAIL.test(m.destino)) return { ok: false, error: "Dirección de correo no válida", definitivo: true };
    if (!m.asunto || m.cuerpo.length > 20_000) return { ok: false, error: "Mensaje incompleto o demasiado largo", definitivo: true };
    return { ok: true, idProveedor: idSimulado("SIM-MAIL") };
  }
}

export class SimuladorWhatsApp implements CanalSaliente {
  readonly canal = "whatsapp" as const;
  readonly proveedor = "simulador-whatsapp";
  readonly simulado = true;
  async enviar(m: MensajeSaliente): Promise<ResultadoEnvio> {
    if (!normalizarTelefonoEC(m.destino)) return { ok: false, error: "Número móvil no válido para Ecuador", definitivo: true };
    if (m.cuerpo.length > 1024) return { ok: false, error: "Texto supera el límite de WhatsApp", definitivo: true };
    return { ok: true, idProveedor: idSimulado("SIM-WA") };
  }
}

export function canales(): Record<MensajeSaliente["canal"], CanalSaliente> {
  // Salvaguarda: aunque se configuren variables de proveedores, el prototipo no tiene adaptadores reales.
  return { correo: new SimuladorCorreo(), whatsapp: new SimuladorWhatsApp() };
}

/** Enmascara el destino para mostrarlo en el panel. */
export function enmascarar(destino: string): string {
  if (destino.includes("@")) {
    const [u, d] = destino.split("@");
    return `${u.slice(0, 1)}${"•".repeat(Math.max(2, Math.min(6, u.length - 1)))}@${d}`;
  }
  const n = destino.replace(/\D/g, "");
  return n.length > 4 ? `${"•".repeat(n.length - 2)}${n.slice(-2)}` : "••••";
}
