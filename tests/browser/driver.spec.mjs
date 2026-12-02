import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { apiSession, adminFixture } from "../fixture.mjs";
test("assigned driver reports a photographed expense from Chromium", async ({
  page,
}) => {
  const admin = apiSession();
  await admin.send("login", await adminFixture());
  const id = "GUIA-" + randomUUID(),
    name = "Conductor " + randomUUID(),
    email = randomUUID() + "@example.invalid",
    password = randomUUID();
  await admin.send("users-create", {
    name,
    email,
    role: "conductor",
    password_raw: password,
  });
  await admin.send("journey-create", {
    id,
    driver: name,
    truck: "QA",
    origin: "Funza",
    destination: "Bogotá",
    fund: 1500,
  });
  await page.goto("/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(/\/conductores\/rutas/);
  await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/journey-list") && r.ok()),
    page.goto("/conductores/gastos"),
  ]);
  await page.getByText("Peajes", { exact: true }).click();
  await page.getByPlaceholder("0.00").fill("300");
  const bytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
    "base64",
  );
  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "peaje.png", mimeType: "image/png", buffer: bytes });
  await page
    .getByPlaceholder("Ej. Cambio de aceite en taller...")
    .fill("Peaje de prueba");
  const recorded = page.waitForResponse((r) =>
    r.url().endsWith("/expense-create"),
  );
  await page.getByRole("button", { name: "Registrar Gasto" }).click();
  expect((await recorded).ok()).toBeTruthy();
  const journey = (await admin.send("journey-list")).find((j) => j.id === id);
  expect(journey.spent).toBe("$300");
  expect(journey.fund).toBe("$1.200");
  const event = (await admin.send("journey-nodes", { id })).find(
    (n) => n.type === "expense",
  );
  expect(event.details.photoUrl).toMatch(/^\/api\/files\//);
});
