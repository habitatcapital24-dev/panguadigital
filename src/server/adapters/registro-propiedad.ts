/**
 * Capa de integración con el Registro de la Propiedad.
 *
 * NO se asume que exista una API oficial. Esta interfaz define lo que la plataforma necesitaría;
 * la integración real dependerá de lo que el Registro autorice (servicio web, intercambio de
 * archivos firmados o consulta asistida por un funcionario), de un convenio y del marco legal
 * aplicable. En el prototipo solo existe `RegistroSimulado`, con datos FICTICIOS y determinísticos.
 */
import { createHash } from "node:crypto";

export type Gravamen = { tipo: "hipoteca" | "prohibicion_enajenar" | "embargo"; detalle: string; inscrito: string };
export type Transferencia = { fecha: string; acto: string; de: string; a: string; repertorio: string };

export type ConsultaRegistral = {
  origen: "simulado" | "registro";
  consultadoAt: string;
  clave: string;
  gravamenes: Gravamen[];
  historial: Transferencia[];
  advertencia: string;
};

export interface RegistroPropiedad {
  readonly nombre: string;
  readonly simulado: boolean;
  consultar(claveCatastral: string): Promise<ConsultaRegistral>;
}

/** Simulador: los resultados dependen solo de la clave (reproducibles) y son ficticios. */
export class RegistroSimulado implements RegistroPropiedad {
  readonly nombre = "Registro de la Propiedad — simulador";
  readonly simulado = true;

  async consultar(clave: string): Promise<ConsultaRegistral> {
    const h = createHash("sha256").update(clave).digest();
    const conGravamen = h[0] % 5 === 0; // ~20 % de los predios
    const transferencias = 1 + (h[1] % 3);
    const anioBase = 1995 + (h[2] % 15);
    const historial: Transferencia[] = Array.from({ length: transferencias }, (_, i) => ({
      fecha: `${anioBase + i * (3 + (h[3 + i] % 6))}-0${1 + (h[6 + i] % 9)}-1${h[9 + i] % 9}`,
      acto: i === 0 ? "Adjudicación (demostrativa)" : "Compraventa (demostrativa)",
      de: i === 0 ? "Entidad ficticia" : `Propietario anterior ficticio ${i}`,
      a: i === transferencias - 1 ? "Titular actual (ver catastro)" : `Propietario anterior ficticio ${i + 1}`,
      repertorio: `REP-DEMO-${(h[12 + i] * 37 + 1000).toString()}`,
    }));
    return {
      origen: "simulado",
      consultadoAt: new Date().toISOString(),
      clave,
      gravamenes: conGravamen ? [{ tipo: "hipoteca", detalle: "Hipoteca abierta a favor de entidad financiera ficticia", inscrito: historial[historial.length - 1].fecha }] : [],
      historial,
      advertencia: "Consulta SIMULADA: datos ficticios generados por el prototipo. No proviene del Registro de la Propiedad.",
    };
  }
}

export function registroPropiedad(): RegistroPropiedad {
  return new RegistroSimulado();
}
