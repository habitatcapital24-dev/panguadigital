import { describe, expect, it } from "vitest";
import { RegistroSimulado } from "@/server/adapters/registro-propiedad";

describe("Registro de la Propiedad (simulador)", () => {
  it("es reproducible por clave, marca el origen simulado y genera fechas válidas", async () => {
    const r = new RegistroSimulado();
    const a = await r.consultar("0501-01-003-0007");
    const b = await r.consultar("0501-01-003-0007");
    expect(a.origen).toBe("simulado");
    expect(a.advertencia).toContain("SIMULADA");
    expect({ ...a, consultadoAt: "" }).toEqual({ ...b, consultadoAt: "" });
    const claves = Array.from({ length: 200 }, (_, i) => `05${i}`);
    for (const c of claves) {
      const x = await r.consultar(c);
      expect(x.historial.length).toBeGreaterThanOrEqual(1);
      for (const t of x.historial) expect(Number.isNaN(Date.parse(t.fecha))).toBe(false);
    }
    const conGravamen = (await Promise.all(claves.map((c) => r.consultar(c)))).filter((x) => x.gravamenes.length).length;
    expect(conGravamen).toBeGreaterThan(10);
    expect(conGravamen).toBeLessThan(80);
  });
});
