/**
 * Auditoría automática de accesibilidad (axe-core) con reglas WCAG 2.0/2.1/2.2 A y AA.
 * Las pruebas automáticas cubren solo una parte de WCAG: complementar con revisión manual
 * (teclado, lector de pantalla, zoom 200 %).
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { actor, CUENTAS } from "./ayudas";

const ETIQUETAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function auditar(page: Page, ruta: string) {
  await page.goto(ruta);
  await page.waitForLoadState("networkidle");
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS)
    .exclude(".leaflet-tile-pane") // teselas de OpenStreetMap (contenido de terceros)
    .analyze();
  const resumen = r.violations.map((v) => `${v.id} [${v.impact}] ${v.nodes.length}× — ${v.help}\n    ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n    ")}`);
  expect(resumen, `Violaciones de accesibilidad en ${ruta}`).toEqual([]);
}

const PUBLICAS = ["/", "/servicios", "/servicios/construccion", "/tramites/permiso-construccion", "/tramites/fraccionamiento", "/normativa", "/normativa/calculadora?avaluo=50000&zona=urbana&cuantia=55000&acto=transferencia&m3=20&categoria=residencial", "/buscar?q=predial",
  "/consulta?numero=PAN-2026-000001&codigo=DEMO2026", "/ingresar", "/registro", "/verificar", "/privacidad"];

for (const ruta of PUBLICAS) {
  test(`accesibilidad pública: ${ruta}`, async ({ page }) => { await auditar(page, ruta); });
}

test("accesibilidad de Mi Pangua", async ({ browser }) => {
  test.setTimeout(180_000);
  const { page, contexto } = await actor(browser, CUENTAS.maria);
  await page.goto("/mi-pangua/tramites");
  const detalle = await page.getByRole("link", { name: /PAN-2026-000002/ }).getAttribute("href");
  for (const ruta of ["/mi-pangua", "/mi-pangua/tramites", detalle!, "/mi-pangua/propiedades", "/mi-pangua/pagos",
    "/mi-pangua/documentos", "/mi-pangua/notificaciones", "/mi-pangua/actividad", "/mi-pangua/perfil"]) {
    await auditar(page, ruta);
  }
  // Predial 2026 según las ordenanzas N.º 31 y 20: desglose visible y accesible (avalúo de USD 50.000)
  await page.goto("/mi-pangua/pagos");
  const fila = page.locator("li").filter({ hasText: "Impuesto predial urbano 2026" }).filter({ hasText: "0501-01-001-0001" });
  await expect(fila.getByRole("button", { name: "Pagar $89,00" })).toBeVisible();
  await fila.getByText("Ver desglose").click();
  await expect(fila.getByText("Impuesto predial urbano (1,60 por mil del avalúo)")).toBeVisible();
  await expect(fila.getByText("Tasa anual de seguridad ciudadana (1 por 10.000 del avalúo)")).toBeVisible();
  const r = await new AxeBuilder({ page }).withTags(ETIQUETAS).analyze();
  expect(r.violations.map((v) => v.id), "Violaciones con el desglose abierto").toEqual([]);
  await contexto.close();
});

test("accesibilidad del panel municipal", async ({ browser }) => {
  test.setTimeout(240_000);
  const planif = await actor(browser, CUENTAS.planificacion);
  await planif.page.goto("/admin?estado=todos");
  const exp = await planif.page.getByRole("link", { name: "PAN-2026-000002" }).getAttribute("href");
  for (const ruta of ["/admin?estado=todos", exp!]) await auditar(planif.page, ruta);
  const admin = await actor(browser, CUENTAS.admin);
  for (const ruta of ["/admin/dashboard", "/admin/usuarios"]) await auditar(admin.page, ruta);
  const catastro = await actor(browser, CUENTAS.catastro);
  await auditar(catastro.page, "/admin/catastro");
  const tecno = await actor(browser, CUENTAS.tecnologia);
  for (const ruta of ["/admin/configuracion", "/admin/notificaciones"]) await auditar(tecno.page, ruta);
  await Promise.all([planif.contexto, admin.contexto, catastro.contexto, tecno.contexto].map((c) => c.close()));
});

test("navegación por teclado: saltar al contenido y foco visible", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  const enlace = page.getByRole("link", { name: "Saltar al contenido" });
  await expect(enlace).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#contenido$/);
  // el foco siguiente tiene un indicador visible (anillo)
  await page.keyboard.press("Tab");
  const sombra = await page.evaluate(() => getComputedStyle(document.activeElement as Element).boxShadow);
  expect(sombra).not.toBe("none");
});
