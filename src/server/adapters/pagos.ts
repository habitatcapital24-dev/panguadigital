/**
 * Adaptador de pagos. En el prototipo SOLO existe el simulador: registra el pago
 * como aprobado en la base sin mover dinero real.
 *
 * Integración futura (requiere autorización y convenio): un proveedor real
 * (pasarela local, entidad financiera o botón de pago bancario) crearía un pago
 * "pendiente", redirigiría al checkout y confirmaría por webhook firmado; la
 * conciliación cruzaría la referencia del proveedor con `pagos.referencia`.
 */
import type { Sesion } from "@/lib/auth/session-token";
import { withSession } from "@/server/db/session";

export interface ProveedorPagos {
  readonly nombre: string;
  readonly simulado: boolean;
  pagarExpediente(sesion: Sesion, expedienteId: string): Promise<{ pagoId: string }>;
  pagarObligacion(sesion: Sesion, obligacionId: string): Promise<{ pagoId: string }>;
}

const claims = (s: Sesion) => ({ sub: s.sub, email: s.email, municipio_id: s.municipio_id });

export class SimuladorPagos implements ProveedorPagos {
  readonly nombre = "Simulador de pagos (sin dinero real)";
  readonly simulado = true;

  async pagarExpediente(sesion: Sesion, expedienteId: string) {
    const r = await withSession(claims(sesion), (tx) =>
      tx.query<{ id: string }>("select app.pagar_expediente_simulado($1) as id", [expedienteId]));
    return { pagoId: r.rows[0].id };
  }

  async pagarObligacion(sesion: Sesion, obligacionId: string) {
    const r = await withSession(claims(sesion), (tx) =>
      tx.query<{ id: string }>("select app.pagar_obligacion_simulada($1) as id", [obligacionId]));
    return { pagoId: r.rows[0].id };
  }
}

export function proveedorPagos(): ProveedorPagos {
  return new SimuladorPagos();
}
