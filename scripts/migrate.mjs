import pg from "pg";
import { readdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
const db = new pg.Client();
await db.connect();
try {
  await db.query("SELECT pg_advisory_lock(710322)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations(version text primary key, digest text not null, applied_at timestamptz default now())",
  );
  for (const f of (await readdir("migrations"))
    .filter((f) => /^\d+_.+\.sql$/.test(f))
    .sort()) {
    const sql = await readFile("migrations/" + f, "utf8");
    const hash = createHash("sha256").update(sql).digest("hex");
    const { rows } = await db.query(
      "SELECT digest FROM schema_migrations WHERE version=$1",
      [f],
    );
    if (rows.length) {
      if (rows[0].digest !== hash) throw Error("Migración modificada: " + f);
      continue;
    }
    await db.query("BEGIN");
    try {
      await db.query(sql);
      await db.query(
        "INSERT INTO schema_migrations(version,digest) VALUES($1,$2)",
        [f, hash],
      );
      await db.query("COMMIT");
    } catch (e) {
      await db.query("ROLLBACK");
      throw e;
    }
    console.log("Aplicada", f);
  }
} finally {
  await db.end();
}
const s3 = new S3Client({
  region: "us-east-1",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
  maxAttempts: 1,
});
const bucket = { Bucket: "evidencias" };
for (let i = 0; ; i++) {
  try {
    try {
      await s3.send(new HeadBucketCommand(bucket));
    } catch (e) {
      if (e.$metadata?.httpStatusCode !== 404) throw e;
      await s3.send(new CreateBucketCommand(bucket));
    }
    break;
  } catch (e) {
    if (i >= 40) throw e;
    await new Promise((r) => setTimeout(r, 1500));
  }
}
