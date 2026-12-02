/**
 * Criterios de aceptación del proyecto, de extremo a extremo, con cuatro actores en
 * contextos de navegador separados: ciudadana, planificación, administración y público.
 */
import { expect, test } from "@playwright/test";
import { actor, CUENTAS, pdfPrueba } from "./ayudas";

test("ciclo completo del permiso de construcción", async ({ browser }) => {
  test.setTimeout(240_000);
  const ciudadana = await actor(browser, CUENTAS.maria);
  const planif = await actor(browser, CUENTAS.planificacion);
  const c = ciudadana.page;
  const f = planif.page;
  f.on("dialog", (d) => d.accept());

  // 1–4. La ciudadana crea la solicitud y completa el formulario
  await c.goto("/mi-pangua/solicitar/permiso-construccion");
  await c.getByRole("button", { name: "Comenzar solicitud" }).click();
  await expect(c).toHaveURL(/\/mi-pangua\/tramites\/[0-9a-f-]{36}$/);
  const urlCiudadana = c.url();
  const idExpediente = urlCiudadana.split("/").pop()!;

  await c.getByLabel("Predio (clave catastral)").selectOption({ label: "0501-01-002-0014 · Av. Ejemplo y Calle Prueba" });
  await c.getByLabel("Tipo de obra").selectOption("Vivienda unifamiliar");
  await c.getByLabel("Área a construir (m²)").fill("120");
  await c.getByLabel("Número de pisos").fill("2");
  await c.getByLabel("Profesional responsable").fill("Arq. Prueba E2E");
  await c.getByLabel("Descripción del proyecto").fill("Vivienda de dos plantas (prueba automatizada).");
  await c.getByRole("button", { name: "Guardar borrador" }).click();
  await expect(c.getByRole("status").filter({ hasText: "Borrador guardado." })).toBeVisible();

  // 5. Adjunta los cinco documentos obligatorios
  const requisitos = ["Cédula del propietario", "Certificado de informe de regulación urbana vigente",
    "Planos arquitectónicos firmados por profesional responsable (PDF)", "Planos estructurales (PDF)",
    "Comprobante de pago del impuesto predial del año en curso"];
  for (const [i, r] of requisitos.entries()) {
    const fila = c.locator("li").filter({ hasText: r }).first();
    await fila.locator("input[type=file]").setInputFiles(pdfPrueba(`documento-${i + 1}.pdf`));
    await expect(fila.getByText(`documento-${i + 1}.pdf`)).toBeVisible();
  }
  await expect(c.getByText(/Faltan \d+ documento/)).toHaveCount(0);

  // 6–7. Envío → número de expediente
  await c.getByRole("button", { name: "Enviar solicitud" }).click();
  await expect(c.getByText("Solicitud recibida")).toBeVisible();
  const numero = (await c.getByText(/PAN-\d{4}-\d{6}/).first().textContent())!.match(/PAN-\d{4}-\d{6}/)![0];

  // 8–10. Planificación toma, revisa documentos y observa
  await f.goto(`/admin/expedientes/${idExpediente}`);
  await expect(f.getByRole("heading", { level: 1 })).toContainText(numero);
  await f.getByRole("button", { name: "Tomar en revisión" }).click();
  await expect(f.getByText("En revisión").first()).toBeVisible();
  await f.getByRole("button", { name: "Aceptar documento-1.pdf" }).click();
  await expect(f.locator("li").filter({ hasText: "documento-1.pdf" }).getByText("aceptado")).toBeVisible();
  await f.getByLabel("Nueva observación (se notifica al ciudadano)").fill("Los planos estructurales deben estar firmados por un ingeniero civil.");
  await f.getByRole("button", { name: "Registrar observación" }).click();
  await expect(f.getByText("Observado").first()).toBeVisible();

  // 11. La ciudadana subsana
  await c.reload();
  await expect(c.getByText("Tu trámite tiene observaciones")).toBeVisible();
  await c.getByLabel("¿Qué corregiste o completaste?").fill("Reemplacé los planos estructurales por la versión firmada por el ingeniero.");
  await c.getByRole("button", { name: "Enviar subsanación" }).click();
  await expect(c.getByText("Tu trámite está en revisión")).toBeVisible();

  // 12. Liquidación y pago simulado
  await f.reload();
  await expect(f.getByRole("button", { name: "Aprobar" })).toHaveCount(0); // sin pago no se aprueba
  await f.getByRole("button", { name: "Solicitar pago (liquidación)" }).click();
  await expect(f.getByText("Pendiente de pago").first()).toBeVisible();

  await c.reload();
  await c.getByRole("button", { name: "Pagar $45,00" }).click();
  await c.getByRole("dialog").getByRole("button", { name: "Confirmar pago" }).click();
  await expect(c).toHaveURL(/\/mi-pangua\/pagos\/[0-9a-f-]{36}$/);
  await expect(c.getByText(/CMP-\d{4}-\d{6}/)).toBeVisible();
  await expect(c.getByText("DOCUMENTO DEMOSTRATIVO — SIN VALIDEZ LEGAL")).toBeVisible();

  // 13–16. Aprobación autorizada, emisión y archivo
  await f.reload();
  await f.getByRole("button", { name: "Aprobar" }).click();
  await expect(f.getByText("Aprobado").first()).toBeVisible();
  await f.getByRole("button", { name: /Emitir documento/ }).click();
  await expect(f.getByText("Finalizado").first()).toBeVisible();
  const codigo = (await f.getByText(/PGD-[A-Z0-9]{10}/).first().textContent())!.match(/PGD-[A-Z0-9]{10}/)![0];

  // El ciudadano descarga el permiso PDF y califica
  await c.goto(urlCiudadana);
  await expect(c.getByRole("heading", { name: "Documento emitido" })).toBeVisible();
  const pdf = await c.request.get(`/api/certificados/${codigo}/pdf?descargar=1`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
  await c.locator("label[for=p5]").click();
  await c.getByRole("button", { name: "Enviar calificación" }).click();
  await expect(c.getByText(/Gracias/)).toBeVisible();

  // El código QR permite verificar el estado sin iniciar sesión
  const publico = await browser.newContext();
  const p = await publico.newPage();
  await p.goto(`/verificar/${codigo}`);
  await expect(p.getByText("Documento registrado y vigente")).toBeVisible();
  await expect(p.getByText("María")).toHaveCount(0);

  // El dashboard refleja las operaciones
  const admin = await actor(browser, CUENTAS.admin);
  await admin.page.goto("/admin/dashboard");
  const hoy = admin.page.locator("div").filter({ has: admin.page.getByText("Recaudado hoy", { exact: true }) }).last();
  await expect(hoy).toContainText("$45,00");
  await expect(admin.page.locator("div").filter({ has: admin.page.getByText("Permisos de construcción", { exact: true }) }).last()).toContainText("1 aprobados");

  for (const ctx of [ciudadana.contexto, planif.contexto, publico, admin.contexto]) await ctx.close();
});
