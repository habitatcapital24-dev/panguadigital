/**
 * Validación de formato de cédula ecuatoriana (módulo 10).
 * Solo verifica estructura; NO consulta registros oficiales.
 */
export function cedulaValida(cedula: string): boolean {
  if (!/^\d{10}$/.test(cedula)) return false;
  const provincia = Number(cedula.slice(0, 2));
  if (!((provincia >= 1 && provincia <= 24) || provincia === 30)) return false;
  if (Number(cedula[2]) >= 6) return false;
  return Number(cedula[9]) === digitoVerificador(cedula.slice(0, 9));
}

export function digitoVerificador(nueve: string): number {
  const coef = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const suma = coef.reduce((acc, c, i) => {
    let v = Number(nueve[i]) * c;
    if (v > 9) v -= 9;
    return acc + v;
  }, 0);
  const r = suma % 10;
  return r === 0 ? 0 : 10 - r;
}

/** Genera una cédula FICTICIA con dígito verificador válido (solo para datos de prueba). */
export function cedulaFicticia(nueve: string): string {
  return nueve + digitoVerificador(nueve);
}
