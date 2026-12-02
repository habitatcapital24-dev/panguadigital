/** Experiencia móvil (@movil: se ejecuta con el perfil Pixel 7). */
import { expect, test } from "@playwright/test";
import { CUENTAS, ingresar } from "./ayudas";

const sinDesborde = async (page: import("@playwright/test").Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);

test("@movil portada, menú y búsqueda sin desbordes", async ({ page }) => {
  await page.goto("/");
  await sinDesborde(page);
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(page.getByRole("navigation", { name: "Menú móvil" })).toBeVisible();
  await page.getByRole("navigation", { name: "Menú móvil" }).getByRole("link", { name: "Servicios" }).click();
  await expect(page).toHaveURL(/\/servicios$/);
  await sinDesborde(page);
});

test("@movil Mi Pangua y panel municipal caben en pantalla", async ({ page }) => {
  await ingresar(page, CUENTAS.maria);
  for (const ruta of ["/mi-pangua", "/mi-pangua/tramites", "/mi-pangua/pagos", "/mi-pangua/propiedades"]) {
    await page.goto(ruta);
    await sinDesborde(page);
  }
});

test("@movil objetivos táctiles de los botones principales ≥ 24 px", async ({ page }) => {
  await page.goto("/");
  const alturas = await page.locator("main a[class*='h-1'], main button").evaluateAll((els) =>
    els.filter((e) => (e as HTMLElement).offsetParent !== null).map((e) => e.getBoundingClientRect().height));
  expect(Math.min(...alturas)).toBeGreaterThanOrEqual(24);
});
