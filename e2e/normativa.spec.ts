/**
 * Normativa de Pangua: calculadora pública y desglose del predial 2026 en Mi Pangua
 * (ordenanzas N.º 31, 30 y 20 del predial y la tasa de seguridad; N.º 152 del Registro; N.º 13 del agua).
 */
import { expect, test } from "@playwright/test";
// El desglose del predial en Mi Pangua se prueba en accesibilidad.spec.ts, que ya inicia sesión como María
// (la suite usa las 20 sesiones por IP que permite el limitador en 15 minutos).

test("la calculadora estima predial, arancel registral y agua con las tablas de las ordenanzas", async ({ page }) => {
  await page.goto("/normativa");
  await page.getByRole("link", { name: /Calculadora de predial/ }).click();
  await expect(page).toHaveURL(/\/normativa\/calculadora$/);

  await page.getByLabel("Avalúo catastral (USD)").fill("50.000");
  await page.getByLabel("Zona del predio").selectOption("urbana");
  await page.locator("#calc-predial").locator("..").getByRole("button", { name: "Calcular" }).click();
  await expect(page.getByText("Carta de pago estimada: $89,00")).toBeVisible();
  await expect(page.getByText("Tasa anual de seguridad ciudadana (1 por 10.000 del avalúo)")).toBeVisible();

  await page.getByLabel("Cuantía del acto o avalúo (USD)").fill("55000");
  await page.locator("#calc-registro").locator("..").getByRole("button", { name: "Calcular" }).click();
  await expect(page.getByText("Arancel de inscripción: $345,00")).toBeVisible();

  await page.getByLabel("Consumo del mes (m³)").fill("20");
  await page.locator("#calc-agua").locator("..").getByRole("button", { name: "Calcular" }).click();
  await expect(page.getByText("Consumo de agua: $4,80")).toBeVisible();
});

test("valores inválidos en la URL no rompen la calculadora", async ({ page }) => {
  const r = await page.goto("/normativa/calculadora?avaluo=-5&zona=<script>&cuantia=1e99&m3=abc");
  expect(r?.status()).toBe(200);
  await expect(page.getByText(/Carta de pago estimada|Arancel de inscripción|Consumo de agua/)).toHaveCount(0);
});
