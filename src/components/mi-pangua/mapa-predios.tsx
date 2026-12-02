"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type PredioPunto = {
  id: string;
  clave: string;
  direccion: string;
  lat: number;
  lng: number;
  geometria: { type: "Polygon"; coordinates: number[][][] } | null;
};

/**
 * Mapa catastral con Leaflet + teselas OpenStreetMap. Los polígonos son FICTICIOS.
 * Se carga solo en el navegador; si las teselas no cargan (sin conexión), los polígonos siguen visibles.
 */
export function MapaPredios({ predios, seleccionado, alto = 360 }: { predios: PredioPunto[]; seleccionado?: string; alto?: number }) {
  const contenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mapa: import("leaflet").Map | undefined;
    let cancelado = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !contenedor.current || predios.length === 0) return;
      mapa = L.map(contenedor.current, { scrollWheelZoom: false, attributionControl: true });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Predios ficticios',
      }).addTo(mapa);

      const capas: import("leaflet").Layer[] = [];
      for (const p of predios) {
        const activo = !seleccionado || seleccionado === p.id;
        const estilo = { color: activo ? "#166534" : "#475569", weight: activo ? 3 : 2, fillColor: activo ? "#22C55E" : "#94a3b8", fillOpacity: 0.35 };
        const capa = p.geometria
          ? L.geoJSON(p.geometria as GeoJSON.Polygon, { style: () => estilo })
          : L.circleMarker([p.lat, p.lng], { ...estilo, radius: 8 });
        const popup = document.createElement("div");
        const t = document.createElement("strong");
        t.textContent = p.clave; // textContent: sin inyección de HTML
        const d = document.createElement("div");
        d.textContent = p.direccion;
        popup.append(t, d);
        capa.bindPopup(popup);
        capa.addTo(mapa);
        capas.push(capa);
      }
      const grupo = L.featureGroup(capas);
      const foco = seleccionado ? capas[predios.findIndex((p) => p.id === seleccionado)] : undefined;
      const limites = foco && "getBounds" in foco ? (foco as import("leaflet").GeoJSON).getBounds() : grupo.getBounds();
      mapa.fitBounds(limites.pad(seleccionado ? 1.5 : 0.3), { maxZoom: 18 });
    })();
    return () => {
      cancelado = true;
      mapa?.remove();
    };
  }, [predios, seleccionado]);

  if (predios.length === 0) return null;
  return (
    <div
      ref={contenedor}
      role="region"
      aria-label="Mapa de tus predios (datos ficticios). La lista de predios ofrece la misma información en texto."
      style={{ height: alto }}
      className="z-0 w-full overflow-hidden rounded-2xl border border-slate-200 bg-niebla"
    />
  );
}
