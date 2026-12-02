"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

type Parroquia = { parroquia: string; lat: number; lng: number; recibidos: number };

/** Solicitudes por parroquia: círculos de un solo tono con área proporcional al volumen. */
export function MapaParroquias({ datos }: { datos: Parroquia[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let mapa: import("leaflet").Map | undefined;
    let cancelado = false;
    (async () => {
      const L = (await import("leaflet")).default;
      const puntos = datos.filter((d) => d.lat != null && d.lng != null);
      if (cancelado || !ref.current || !puntos.length) return;
      mapa = L.map(ref.current, { scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "&copy; OpenStreetMap · datos ficticios" }).addTo(mapa);
      const max = Math.max(1, ...puntos.map((p) => Number(p.recibidos)));
      const capas = puntos.map((p) => {
        const c = L.circleMarker([Number(p.lat), Number(p.lng)], {
          radius: 8 + 26 * Math.sqrt(Number(p.recibidos) / max), color: "#ffffff", weight: 2, fillColor: "#15803d", fillOpacity: 0.75,
        });
        const t = document.createElement("div");
        t.textContent = `${p.parroquia}: ${p.recibidos} solicitudes`;
        c.bindTooltip(t, { direction: "top" });
        return c.addTo(mapa!);
      });
      mapa.fitBounds(L.featureGroup(capas).getBounds().pad(0.4));
    })();
    return () => { cancelado = true; mapa?.remove(); };
  }, [datos]);
  return <div ref={ref} role="region" aria-label="Mapa de solicitudes por parroquia; la tabla adjunta contiene los mismos datos" className="z-0 h-80 w-full overflow-hidden rounded-xl border border-slate-200 bg-niebla" />;
}
