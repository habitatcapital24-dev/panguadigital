"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { PredioCatastro } from "@/server/panel";

import { COLOR_OTRO as OTRO, COLOR_USO } from "@/lib/colores";
const usd = (n: number) => new Intl.NumberFormat("es-EC", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

type Props = { predios: PredioCatastro[]; parroquias: { nombre: string; lat: number; lng: number }[]; verDeuda: boolean };

/**
 * Mapa catastral con capas: uso de suelo, trámites activos, impuesto pendiente (solo si el rol
 * puede verlo) y cabeceras parroquiales. Geometrías ficticias. Los textos de popups se insertan
 * con textContent (sin HTML de los datos).
 */
export function MapaCatastral({ predios, parroquias, verDeuda }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<import("leaflet").Map | null>(null);
  const capasRef = useRef<Map<string, import("leaflet").GeoJSON>>(new Map());
  const [busqueda, setBusqueda] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !ref.current) return;
      const mapa = L.map(ref.current, { scrollWheelZoom: true });
      mapaRef.current = mapa;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap · predios ficticios" }).addTo(mapa);

      const bloque = (lineas: [string, string][]) => {
        const div = document.createElement("div");
        for (const [k, v] of lineas) {
          const p = document.createElement("div");
          const b = document.createElement("strong");
          b.textContent = `${k}: `;
          p.append(b, document.createTextNode(v));
          div.append(p);
        }
        return div;
      };

      const uso = L.layerGroup();
      const activos = L.layerGroup();
      const deuda = L.layerGroup();
      const cabeceras = L.layerGroup();
      const todos: import("leaflet").Layer[] = [];

      for (const p of predios) {
        if (!p.geometria) continue;
        const color = COLOR_USO[p.uso_suelo] ?? OTRO;
        const capa = L.geoJSON(p.geometria as GeoJSON.Polygon, { style: { color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 0.7 } });
        capa.bindPopup(bloque([
          ["Clave", p.clave_catastral], ["Dirección", p.direccion ?? "—"], ["Parroquia", p.parroquia], ["Uso", `${p.uso_suelo} (${p.zona})`],
          ["Terreno", `${p.area_terreno_m2.toLocaleString("es-EC")} m²`], ["Construcción", `${p.area_construccion_m2.toLocaleString("es-EC")} m²`],
          ["Avalúo", p.avaluo == null ? "—" : usd(p.avaluo)], ["Titular", p.titular ?? "Restringido"], ["Trámites activos", String(p.activos)],
          ...(p.deuda != null ? [["Impuesto pendiente", usd(p.deuda)] as [string, string]] : []),
        ]));
        capa.addTo(uso);
        capasRef.current.set(p.clave_catastral.toLowerCase(), capa);
        todos.push(capa);
        if (p.activos > 0) {
          L.geoJSON(p.geometria as GeoJSON.Polygon, { style: { color: "#0f172a", weight: 3, dashArray: "6 4", fill: false }, interactive: false }).addTo(activos);
        }
        if (p.deuda != null && p.deuda > 0) {
          L.circleMarker([p.centro_lat, p.centro_lng], { radius: 6, color: "#ffffff", weight: 2, fillColor: "#b45309", fillOpacity: 1 })
            .bindTooltip(`Pendiente ${usd(p.deuda)}`).addTo(deuda);
        }
      }
      for (const pa of parroquias) {
        L.circleMarker([pa.lat, pa.lng], { radius: 5, color: "#0f172a", weight: 2, fillColor: "#ffffff", fillOpacity: 1 })
          .bindTooltip(pa.nombre, { permanent: true, direction: "right", className: "etiqueta-parroquia" }).addTo(cabeceras);
      }
      uso.addTo(mapa);
      activos.addTo(mapa);
      cabeceras.addTo(mapa);
      const overlays: Record<string, import("leaflet").Layer> = { "Predios por uso de suelo": uso, "Con trámites activos (borde punteado)": activos, "Cabeceras parroquiales": cabeceras };
      if (verDeuda) { overlays["Con impuesto pendiente"] = deuda; deuda.addTo(mapa); }
      L.control.layers(undefined, overlays, { collapsed: false }).addTo(mapa);

      const leyenda = new L.Control({ position: "bottomleft" });
      leyenda.onAdd = () => {
        const div = L.DomUtil.create("div", "rounded-lg bg-white/95 p-2 text-xs shadow");
        for (const [k, c] of Object.entries(COLOR_USO)) {
          const fila = document.createElement("div");
          fila.style.display = "flex"; fila.style.alignItems = "center"; fila.style.gap = "6px";
          const sw = document.createElement("span");
          sw.style.cssText = `display:inline-block;width:12px;height:12px;border-radius:3px;background:${c}`;
          fila.append(sw, document.createTextNode(k));
          div.append(fila);
        }
        return div;
      };
      leyenda.addTo(mapa);
      if (todos.length) mapa.fitBounds(L.featureGroup(todos).getBounds().pad(0.05));
    })();
    return () => { cancelado = true; mapaRef.current?.remove(); mapaRef.current = null; capasRef.current.clear(); };
  }, [predios, parroquias, verDeuda]);

  function buscar(e: React.FormEvent) {
    e.preventDefault();
    const clave = busqueda.trim().toLowerCase();
    const capa = capasRef.current.get(clave) ?? [...capasRef.current.entries()].find(([k]) => k.includes(clave))?.[1];
    if (!clave || !capa || !mapaRef.current) { setAviso("No se encontró un predio con esa clave."); return; }
    setAviso(null);
    mapaRef.current.fitBounds(capa.getBounds().pad(2), { maxZoom: 18 });
    capa.openPopup();
  }

  return (
    <div className="space-y-3">
      <form onSubmit={buscar} role="search" className="flex flex-wrap items-center gap-2">
        <label htmlFor="buscar-clave" className="text-sm font-semibold">Buscar clave catastral</label>
        <input id="buscar-clave" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="0501-01-001-0001" className="h-10 w-56 rounded-lg border border-slate-300 px-3 text-sm" />
        <button className="h-10 rounded-lg bg-institucional px-4 text-sm font-semibold text-white">Ubicar</button>
        <span aria-live="polite" className="text-sm text-red-700">{aviso}</span>
      </form>
      <div ref={ref} role="region" aria-label="Mapa catastral con capas; la tabla inferior contiene los mismos datos" className="z-0 h-[560px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-niebla" />
    </div>
  );
}
