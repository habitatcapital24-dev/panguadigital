import { headers } from "next/headers";
import { cache } from "react";
import { withAnon } from "./db/session";

export type Municipio = {
  id: string; slug: string; nombre: string; provincia: string | null;
  contacto: { telefono?: string; correo?: string; direccion?: string; horario?: string };
  textos: { eslogan?: string; aviso?: string };
};

/**
 * Resuelve el municipio (tenant) por dominio configurado; si no coincide,
 * usa DEFAULT_TENANT_SLUG. Cacheado por request.
 */
export const municipioActual = cache(async (): Promise<Municipio> => {
  const host = ((await headers()).get("host") ?? "").split(":")[0].toLowerCase();
  const porDefecto = process.env.DEFAULT_TENANT_SLUG || "pangua";
  const fila = await withAnon(async (tx) => {
    const { rows } = await tx.query<Municipio>(
      `select m.id, m.slug, m.nombre, m.provincia, c.contacto, c.textos
         from municipios m join configuracion_municipal c on c.municipio_id = m.id
        where m.activo and (m.dominio = $1 or m.slug = $2)
        order by (m.dominio = $1) desc nulls last
        limit 1`,
      [host, porDefecto]);
    return rows[0];
  });
  if (!fila) throw new Error(`Municipio no configurado: ${porDefecto}`);
  return fila;
});
