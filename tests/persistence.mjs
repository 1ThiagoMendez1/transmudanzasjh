import {promisify} from "node:util";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { assertTestStack, apiSession, base, quoteData } from "./fixture.mjs";
test(
  "SQL rows, Redis session and S3 bytes persist across QA container recreation",
  { timeout: 210000 },
  async () => {
    await assertTestStack();
    const client = apiSession();
    const q = await client.send("quote-create", quoteData);
    const bytes = Buffer.from("%PDF-1.4\nprueba de persistencia\n%%EOF");
    const response = await fetch(
      base + "/api/files?owner=quote&kind=document&id=" + q.id,
      {
        method: "POST",
        headers: { ...client.headers(), "X-File-Name": "persistencia.pdf" },
        body: bytes,
      },
    );
    assert.equal(response.status, 201);
    const { url } = await response.json();
    await promisify(execFile)(
      "docker",
      [
        "compose",
        "--env-file",
        ".env.test",
        "-p",
        "transmudanzasjh-qa",
        "up",
        "-d",
        "--no-build",
        "--force-recreate",
        "--wait",
        "--wait-timeout",
        "150",
      ],
      {  timeout: 180000 },
    );
    await assertTestStack();
    const detail = await client.send("quote-detail", { id: q.id });
    assert.equal(detail.documents[0].url, url);
    const download = await fetch(base + url, { headers: client.headers() });
    assert.equal(download.status, 200);
    assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes);
  },
);
