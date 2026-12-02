/**
 * Controles de acceso vistos desde el navegador (complementan las pruebas RLS en Vitest).
 */
import { expect, test } from "@playwright/test";
import { actor, CUENTAS, ingresar, pdfPrueba } from "./ayudas";

test("las áreas privadas exigen sesión y el panel exige ser funcionario", async ({ page, browser }) => {
  await page.goto("/mi-pangua");
  await expect(page).toHaveURL(/\/ingresar\?siguiente=%2Fmi-pangua/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/ingresar/);
  const { page: c, contexto } = await actor(browser, CUENTAS.carlos);
  await c.goto("/admin");
  await expect(c).toHaveURL(/\/mi-pangua\?aviso=sin-acceso/);
  await contexto.close();
});

test("un ciudadano no puede ver el expediente ni descargar documentos de otra persona", async ({ browser }) => {
  const maria = await actor(browser, CUENTAS.maria);
  await maria.page.goto("/mi-pangua/solicitar/certificado-catastral");
  await maria.page.getByRole("button", { name: "Comenzar solicitud" }).click();
  await expect(maria.page).toHaveURL(/\/mi-pangua\/tramites\/[0-9a-f-]{36}$/);
  const urlExpediente = maria.page.url();
  // El certificado catastral tiene un solo requisito documental
  await maria.page.locator("input[type=file]").first().setInputFiles(pdfPrueba("cedula-privada.pdf"));
  await expect(maria.page.getByText("cedula-privada.pdf")).toBeVisible();
  const enlace = (await maria.page.getByRole("link", { name: "Descargar" }).first().getAttribute("href"))!;
  expect((await maria.page.request.get(enlace)).status()).toBe(200);

  const carlos = await actor(browser, CUENTAS.carlos);
  await carlos.page.goto(urlExpediente);
  await expect(carlos.page.getByText("No encontramos esta página")).toBeVisible();
  expect((await carlos.page.request.get(enlace)).status()).toBe(403); // el enlace firmado es personal

  const anonimo = await browser.newContext();
  expect((await anonimo.request.get(`http://localhost:3200${enlace}`)).status()).toBe(401);
  await Promise.all([maria.contexto.close(), carlos.contexto.close(), anonimo.close()]);
});

test("cerrar sesión revoca el token en el servidor (una cookie copiada deja de servir)", async ({ browser }) => {
  const original = await actor(browser, CUENTAS.atencion);
  const cookies = await original.contexto.cookies();
  // Cerrar sesión desde la interfaz
  await original.page.goto("/admin");
  await original.page.locator("form:has(button[aria-label^='Salir (cerrar sesión'])").evaluate((f: HTMLFormElement) => f.requestSubmit());
  await expect(original.page).toHaveURL("http://localhost:3200/");

  // Un atacante que copió la cookie antes del cierre ya no accede
  const copia = await browser.newContext();
  await copia.addCookies(cookies);
  const p = await copia.newPage();
  await p.goto("/admin");
  await expect(p).toHaveURL(/\/ingresar/);
  await Promise.all([original.contexto.close(), copia.close()]);
});

test("cabeceras de seguridad en producción", async ({ request }) => {
  const r = await request.get("/");
  const h = r.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("object-src 'none'");
  expect(h["strict-transport-security"]).toContain("max-age=");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-powered-by"]).toBeUndefined();
});

test("límite de intentos de inicio de sesión", async ({ page }) => {
  await page.goto("/ingresar");
  for (let i = 0; i < 6; i++) {
    await page.getByLabel("Correo electrónico").fill(CUENTAS.valle);
    await page.getByLabel("Contraseña", { exact: true }).fill(`incorrecta-${i}`);
    // Espera la respuesta de cada intento antes del siguiente
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Ingresar" }).click()]);
    await expect(page.getByRole("button", { name: "Ingresar" })).toBeEnabled();
  }
  await expect(page.locator("main").getByRole("alert")).toContainText("Demasiados intentos");
});

test("la consulta pública no revela datos personales", async ({ page }) => {
  await page.goto("/consulta?numero=PAN-2026-000001&codigo=DEMO2026");
  await expect(page.getByText("Expediente encontrado")).toBeVisible();
  await expect(page.getByText("María")).toHaveCount(0);
  await page.goto("/consulta?numero=PAN-2026-000001&codigo=ZZZZZZZZ");
  await expect(page.locator("main").getByRole("alert")).toContainText("No encontramos");
});

test("el registro valida la cédula antes de enviar", async ({ page }) => {
  await page.goto("/registro");
  await page.getByLabel("Cédula").fill("0500001234");
  await page.getByLabel("Nombres").click();
  await expect(page.getByText("Número de cédula no válido")).toBeVisible();
});

test("sin errores de consola (CSP) en la portada y el mapa", async ({ page }) => {
  const errores: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  await page.goto("/");
  await ingresar(page, CUENTAS.maria);
  await page.goto("/mi-pangua/propiedades");
  await expect(page.locator(".leaflet-container")).toBeVisible();
  expect(errores.filter((e) => !/tile\.openstreetmap\.org/.test(e))).toEqual([]);
});
