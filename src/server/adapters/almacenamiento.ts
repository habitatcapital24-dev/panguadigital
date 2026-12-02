/**
 * Almacenamiento PRIVADO de documentos.
 * - Local (prototipo): carpeta fuera de /public (`.data/archivos`), nunca servida directamente.
 * - Producción: implementar la misma interfaz sobre Supabase Storage (bucket privado + URLs firmadas).
 * Los archivos solo se entregan a través de /api/documentos/[id] tras verificar sesión, firma temporal y RLS.
 */
import fs from "node:fs/promises";
import path from "node:path";

export interface Almacenamiento {
  guardar(ruta: string, contenido: Uint8Array): Promise<void>;
  leer(ruta: string): Promise<Buffer>;
  eliminar(ruta: string): Promise<void>;
}

class AlmacenamientoLocal implements Almacenamiento {
  private base = path.resolve(process.cwd(), process.env.STORAGE_DIR || ".data/archivos");

  /** Impide salir de la carpeta base (path traversal). */
  private resolver(ruta: string): string {
    if (!/^[a-zA-Z0-9/_.-]+$/.test(ruta) || ruta.includes("..")) throw new Error("ruta_invalida");
    const completa = path.resolve(this.base, ruta);
    if (!completa.startsWith(this.base + path.sep)) throw new Error("ruta_invalida");
    return completa;
  }

  async guardar(ruta: string, contenido: Uint8Array) {
    const destino = this.resolver(ruta);
    await fs.mkdir(path.dirname(destino), { recursive: true });
    await fs.writeFile(destino, contenido, { flag: "wx" }); // nunca sobrescribe
  }

  async leer(ruta: string) {
    return fs.readFile(this.resolver(ruta));
  }

  async eliminar(ruta: string) {
    await fs.rm(this.resolver(ruta), { force: true });
  }
}

let instancia: Almacenamiento | null = null;
export function almacenamiento(): Almacenamiento {
  return (instancia ??= new AlmacenamientoLocal());
}
