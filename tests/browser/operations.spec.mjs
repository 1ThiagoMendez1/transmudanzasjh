import { test, expect } from "@playwright/test";
import {
  adminFixture,
  apiSession,
  assertTestStack,
  base,
  quoteData,
} from "../fixture.mjs";
test.beforeAll(async () => {
  await assertTestStack();
});
test("staff login, dashboard and operational pages", async ({ page }) => {
  const admin = await adminFixture();
  await page.goto("/login");
  await page.locator("input[type=email]").fill(admin.email);
  await page.locator("input[type=password]").fill(admin.password);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { name: "Visión General" }),
  ).toBeVisible();
  for (const path of ["/quotes", "/rutas-activas", "/finanzas"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page).toHaveURL(base + path);
  }
});
test("public quote wizard issues a real quote code", async ({ page }) => {
  await page.goto("/solicitar-cotizacion");
  await page.getByPlaceholder("Ej: Bogotá").fill("Funza");
  await page.getByPlaceholder("Ej: Medellín").fill("Bogotá");
  await page.locator("input[type=date]").fill("2028-02-01");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByPlaceholder("Ej: Juan Pérez").fill("Cliente QA");
  await page.getByPlaceholder("Ej: 1010123456").fill("1010123456");
  await page.getByPlaceholder("Ej: 300 123 4567").fill("3000000000");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.locator("textarea").fill("Inventario de prueba");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("button", { name: "Solicitar Cotización" }).click();
  await expect(page.getByText(/^TRANS-[A-F0-9]{20}$/)).toBeVisible();
});
test("portal login, upload, private download after reload and chat", async ({
  page,
}) => {
  const s = apiSession(),
    q = await s.send("quote-create", quoteData);
  await page.goto("/portal-cliente");
  await page.getByPlaceholder("Ej: 1010123456").fill(quoteData.clientDocument);
  await page.getByPlaceholder("Ej: TRANS-1234").fill(q.id);
  await page.getByRole("button", { name: "Ingresar al Portal" }).click();
  await expect(page).toHaveURL(base + "/portal-cliente/" + q.id);
  const bytes = Buffer.from("%PDF-1.4\nfixture\n%%EOF");
  await page
    .locator("input[type=file]")
    .last()
    .setInputFiles({
      name: "evidencia-qa.pdf",
      mimeType: "application/pdf",
      buffer: bytes,
    });
  const file = page.getByRole("link", { name: "evidencia-qa.pdf" });
  await expect(file).toBeVisible();
  await page.reload();
  await expect(file).toBeVisible();
  const res = await page.request.get(await file.getAttribute("href"));
  expect(res.ok()).toBeTruthy();
  expect(await res.body()).toEqual(bytes);
  const msg = page.getByPlaceholder("Escribe tu mensaje aquí...");
  await msg.fill("Mensaje desde Chromium");
  await msg.press("Enter");
  await expect(
    page.getByText("Mensaje desde Chromium", { exact: true }),
  ).toBeVisible();
});
