import { test, before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { base, apiSession, adminFixture, quoteData } from "./fixture.mjs";
const admin = apiSession(),
  client = apiSession(),
  driver = apiSession(),
  accountant = apiSession(),
  other = apiSession();
const driverName = "QA " + randomUUID(),
  id = "GUIA-" + randomUUID();
let q, file;
before(async () => {
  await admin.send("login", await adminFixture());
  for (const [s, role, name] of [
    [driver, "conductor", driverName],
    [accountant, "contador", "Contabilidad QA"],
    [other, "conductor", "Otro " + randomUUID()],
  ]) {
    const email = randomUUID() + "@example.invalid",
      password = randomUUID();
    await admin.send("users-create", {
      name,
      email,
      password_raw: password,
      role,
    });
    await s.send("login", { email, password });
  }
});
test("health reports all dependencies", async () =>
  assert.equal((await fetch(base + "/api/health")).status, 200));
test("anonymous and role based access", async () => {
  await client.send("users-list", {}, 401);
  await accountant.send("users-list", {}, 403);
  const rows = await admin.send("users-list");
  assert.ok(rows.length);
  assert.ok(rows.every((r) => !("password_hash" in r)));
});
test("quote login and simultaneous private messages", async () => {
  q = await client.send("quote-create", quoteData);
  assert.match(q.id, /^TRANS-[A-F0-9]{20}$/);
  await client.send("portal-logout");
  assert.equal(
    await client.send("portal-login", { id: q.id, clientDocument: "wrong" }),
    null,
  );
  await client.send("quote-detail", { id: q.id }, 404);
  const view = await client.send("portal-login", {
    id: q.id,
    clientDocument: quoteData.clientDocument,
  });
  assert.equal(view.clientName, quoteData.clientName);
  await Promise.all([
    client.send("quote-message", { id: q.id, text: "cliente" }),
    admin.send("quote-message", { id: q.id, text: "asesor" }),
  ]);
  assert.deepEqual(
    (await client.send("quote-detail", q)).messages.map((m) => m.sender).sort(),
    ["admin", "client"],
  );
});
test("private evidence preserves bytes and protects downloads", async () => {
  const content = Buffer.from("%PDF-1.4\nQA\n%%EOF");
  const res = await fetch(
    base + "/api/files?owner=quote&kind=document&id=" + q.id,
    {
      method: "POST",
      headers: { ...client.headers(), "X-File-Name": "prueba.pdf" },
      body: content,
    },
  );
  assert.equal(res.status, 201);
  file = (await res.json()).url;
  assert.equal((await fetch(base + file)).status, 404);
  assert.deepEqual(
    Buffer.from(
      await (
        await fetch(base + file, { headers: client.headers() })
      ).arrayBuffer(),
    ),
    content,
  );
  assert.equal((await admin.send("quote-detail", q)).documents[0].url, file);
});
test("invalid file rejection", async () => {
  const r = await fetch(base + "/api/files?owner=quote&kind=photo&id=" + q.id, {
    method: "POST",
    headers: client.headers(),
    body: "invalid",
  });
  assert.equal(r.status, 415);
});
test("dispatch links driver, quote and initial nodes", async () => {
  await admin.send("journey-create", {
    id,
    driver: driverName,
    truck: "QA-001",
    origin: "Funza",
    destination: "Bogotá",
    fund: 10000,
    quoteId: q.id,
  });
  assert.equal((await driver.send("journey-nodes", { id })).length, 3);
  assert.equal((await admin.send("quote-detail", q)).status, "Aceptada");
  await other.send("journey-nodes", { id }, 404);
});
test("concurrent expenses update all balances and events", async () => {
  await Promise.all(
    [150, 200, 450].map((amount) =>
      driver.send("expense-create", {
        id,
        category: "Peaje",
        description: "QA",
        amount,
      }),
    ),
  );
  const row = (await driver.send("journey-list")).find((j) => j.id === id);
  assert.equal(row.spent, "$800");
  assert.equal(row.fund, "$9.200");
  assert.equal(
    (await accountant.send("expense-list")).filter((e) => e.journey_id === id)
      .length,
    3,
  );
  assert.equal(
    (await driver.send("journey-nodes", { id })).filter(
      (n) => n.type === "expense",
    ).length,
    3,
  );
});
test("denied movements leave ledger intact", async () => {
  await driver.send(
    "expense-create",
    { id, category: "Peaje", amount: -100, description: "" },
    400,
  );
  await other.send(
    "expense-create",
    { id, amount: 100, category: "Peaje", description: "" },
    404,
  );
  assert.equal((await driver.send("journey-nodes", { id })).length, 6);
});
test("event approval and route closure", async () => {
  await driver.send("journey-event", {
    id,
    type: "route_request",
    label: "Parada solicitada",
    details: { address: "Funza" },
  });
  const node = (await driver.send("journey-nodes", { id })).at(-1);
  await driver.send(
    "journey-edit",
    { id, nodeId: node.id, changes: { status: "pending" } },
    403,
  );
  await admin.send("journey-edit", {
    id,
    nodeId: node.id,
    changes: { status: "pending", type: "delivery" },
  });
  await driver.send("journey-finish", { id });
  assert.equal((await client.send("tracking", { id })).progress, 100);
  await driver.send(
    "expense-create",
    { id, amount: 1, category: "Peaje", description: "" },
    409,
  );
});
test("closed portal revokes file and quote access", async () => {
  await admin.send("quote-lock", q);
  await client.send("quote-detail", q, 404);
  assert.equal(
    (await fetch(base + file, { headers: client.headers() })).status,
    404,
  );
  assert.equal(
    (await fetch(base + file, { headers: admin.headers() })).status,
    200,
  );
});
test("catalog, public PQRSF, reporting and chat", async () => {
  const r = await admin.send("catalog-create", {
    collection: "fleet",
    data: {
      plate: "QA",
      brand: "QA",
      model: "2026",
      capacity_kg: 1000,
      type: "Furgón",
      status: "Disponible",
    },
  });
  await admin.send("catalog-update", {
    collection: "fleet",
    id: r.id,
    data: { capacity_kg: 2000 },
  });
  assert.equal(
    (await admin.send("catalog-list", { collection: "fleet" })).find(
      (v) => v.id === r.id,
    ).capacity_kg,
    2000,
  );
  const p = await client.send("catalog-create", {
    collection: "pqrsf",
    data: {
      nombre: "QA",
      correo: "qa@example.invalid",
      telefono: "3000000000",
      fecha_servicio: "2027-01-01",
      tipo_servicio: "Otro",
      tipo_solicitud: "Petición",
      puntualidad: 4,
      cuidado: 5,
      amabilidad: 5,
      seguridad: 5,
      agilidad: 5,
      mensaje: "Integración",
    },
  });
  assert.equal(p.estado, "Pendiente");
  await accountant.send("report");
  await driver.send("report", {}, 403);
  await driver.send("chat-send", { text: id });
  assert.ok((await admin.send("chat-list")).some((m) => m.text === id));
});
test("Redis limits incorrect portal attempts", async () => {
  const key = randomUUID();
  for (let i = 0; i < 30; i++)
    await client.send("portal-login", { id: key, clientDocument: "invalid" });
  await client.send(
    "portal-login",
    { id: key, clientDocument: "invalid" },
    429,
  );
});
