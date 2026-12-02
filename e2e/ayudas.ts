import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

export const CLAVE = "Demo.Pangua.2026";
export const CUENTAS = {
  maria: "ciudadana@demo.pangua.test",
  carlos: "ciudadano2@demo.pangua.test",
  planificacion: "planificacion@demo.pangua.test",
  catastro: "catastro@demo.pangua.test",
  admin: "admin@demo.pangua.test",
  tecnologia: "tecnologia@demo.pangua.test",
  atencion: "atencion@demo.pangua.test",
  valle: "ciudadano@demo.valleverde.test",
} as const;

/** Inicia sesión con el formulario real y devuelve la página ya autenticada. */
export async function ingresar(page: Page, email: string, siguiente?: string) {
  await page.goto(siguiente ? `/ingresar?siguiente=${encodeURIComponent(siguiente)}` : "/ingresar");
  await page.getByLabel("Correo electrónico").fill(email);
  await page.getByLabel("Contraseña", { exact: true }).fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).not.toHaveURL(/\/ingresar/);
}

/** Contexto de navegador independiente por actor (cookies separadas). */
export async function actor(browser: Browser, email: string): Promise<{ contexto: BrowserContext; page: Page }> {
  const contexto = await browser.newContext();
  const page = await contexto.newPage();
  await ingresar(page, email);
  return { contexto, page };
}

/** PDF mínimo válido para adjuntar como documento de prueba. */
export function pdfPrueba(nombre: string) {
  return { name: nombre, mimeType: "application/pdf", buffer: Buffer.from(`%PDF-1.4\n% ${nombre} (prueba E2E)\n%%EOF\n`) };
}
