import { execFileSync } from "node:child_process";
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
export const base = "http://127.0.0.1:18081";
const compose = [
  "compose",
  "--env-file",
  ".env.test",
  "-p",
  "transmudanzasjh-qa",
];
export async function assertTestStack() {
  const h = await fetch(base + "/api/health");
  assert.equal(h.status, 200);
  assert.deepEqual(await h.json(), {
    postgres: "ok",
    redis: "ok",
    storage: "ok",
    environment: "test",
  });
  assert.equal(
    execFileSync("docker", [...compose, "port", "proxy", "80"], {
      encoding: "utf8",
    }).trim(),
    "127.0.0.1:18081",
  );
  const service = execFileSync("docker", [...compose, "ps", "-q", "postgres"], {
    encoding: "utf8",
  }).trim();
  const volume = execFileSync(
    "docker",
    ["inspect", "--format", "{{range .Mounts}}{{.Name}}{{end}}", service],
    { encoding: "utf8" },
  ).trim();
  assert.equal(
    volume,
    "transmudanzasjh-qa_db",
    "Solo se permite la base aislada de QA",
  );
}
export async function adminFixture() {
  await assertTestStack();
  const email = randomUUID() + "@example.invalid",
    password = randomBytes(24).toString("hex");
  execFileSync(
    "docker",
    [
      ...compose,
      "run",
      "--rm",
      "--no-deps",
      "-T",
      "-e",
      "ADMIN_EMAIL",
      "-e",
      "ADMIN_PASSWORD",
      "migrate",
      "node",
      "scripts/create-admin.mjs",
    ],
    {
      env: { ...process.env, ADMIN_EMAIL: email, ADMIN_PASSWORD: password },
      stdio: "pipe",
    },
  );
  return { email, password };
}
export function apiSession() {
  const jar = new Map();
  const headers = () => ({
    Origin: base,
    Cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "),
  });
  async function send(action, body = {}, status = 200) {
    const r = await fetch(base + "/api/operations/" + action, {
      method: "POST",
      headers: { ...headers(), "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    for (const line of r.headers.getSetCookie()) {
      const pair = line.split(";")[0];
      const i = pair.indexOf("=");
      jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
    const data = await r.json();
    assert.equal(r.status, status, action + ": " + (data?.error || r.status));
    return data;
  }
  return { send, headers };
}
export const quoteData = {
  clientName: "Cliente de prueba",
  clientPhone: "3000000000",
  clientDocument: "QA-12345",
  origin: "Funza",
  destination: "Bogotá",
  description: "Prueba de integración",
  estimatedDate: "2027-02-01",
};
