/**
 * Punto de integración para firma electrónica.
 * En el prototipo NO existe firma: los documentos declaran expresamente que no están firmados
 * y nunca se dibuja ni simula una firma o sello oficial.
 *
 * Integración futura (requiere convenio y autorización): proveedor acreditado de certificados
 * de firma electrónica (PAdES sobre el PDF generado), con el certificado del funcionario
 * custodiado por el proveedor o en un HSM, y verificación de la firma en /verificar.
 */
export interface ProveedorFirma {
  readonly disponible: boolean;
  readonly descripcion: string;
  firmar(pdf: Uint8Array, firmante: { usuarioId: string; nombre: string }): Promise<Uint8Array>;
}

class SinFirma implements ProveedorFirma {
  readonly disponible = false;
  readonly descripcion = "Sin proveedor de firma configurado (prototipo): documento no firmado.";
  async firmar(pdf: Uint8Array) {
    return pdf;
  }
}

export function proveedorFirma(): ProveedorFirma {
  return new SinFirma();
}
