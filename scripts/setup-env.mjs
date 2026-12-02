import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
const file = process.argv[2] || ".env";
if (![".env", ".env.test"].includes(file))
  throw Error("Archivo de entorno inválido");
let config = readFileSync(".env.example", "utf8").replace(
  /^(POSTGRES_PASSWORD|S3_ACCESS_KEY|S3_SECRET_KEY|SESSION_SECRET)=$/gm,
  (_, k) => k + "=" + randomBytes(32).toString("hex"),
);
if (file === ".env.test")
  config = config
    .replaceAll("8080", "18081")
    .replace("APP_ENV=production", "APP_ENV=test");
try {
  writeFileSync(file, config, { mode: 0o600, flag: "wx" });
  console.log("Configuración creada:", file);
} catch (e) {
  if (e.code !== "EEXIST") throw e;
  console.log("Se conserva", file);
}
