import { readFileSync, writeFileSync } from "node:fs";
const source = readFileSync("compose.yaml", "utf8");
const local = '    ports: ["127.0.0.1:${PROXY_PORT:-8080}:80"]';
if (!source.includes(local)) throw Error("No se encontró el puerto local del proxy");
const expected = source.replace(local, '    expose: ["80"]');
if (process.argv.includes("--check")) {
  if (readFileSync("compose.dokploy.yaml", "utf8") !== expected) {
    throw Error("Ejecuta node scripts/sync-dokploy.mjs");
  }
} else writeFileSync("compose.dokploy.yaml", expected);
