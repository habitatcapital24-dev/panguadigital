/**
 * Limitador de solicitudes en memoria (ventana deslizante simple).
 * Suficiente para el prototipo de una sola instancia. En producción
 * reemplazar por un almacén compartido (p. ej. Redis/Upstash o tabla Postgres).
 */
const g = globalThis as unknown as { __panguaRl?: Map<string, number[]> };
const registros: Map<string, number[]> = (g.__panguaRl ??= new Map<string, number[]>());

export function limitar(clave: string, maximo: number, ventanaMs: number): { permitido: boolean; reintentarEnS: number } {
  const ahora = Date.now();
  const marcas = (registros.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (marcas.length >= maximo) {
    registros.set(clave, marcas);
    return { permitido: false, reintentarEnS: Math.ceil((ventanaMs - (ahora - marcas[0])) / 1000) };
  }
  marcas.push(ahora);
  registros.set(clave, marcas);
  return { permitido: true, reintentarEnS: 0 };
}
