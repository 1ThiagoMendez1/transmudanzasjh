import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import {
  actor,
  bucket,
  storage,
  transaction,
  quoteAccess,
  routeAccess,
  fail,
  text,
  sameOrigin,
  errorResponse,
  limit,
} from "@/server/core";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const q = new URL(req.url).searchParams;
    const owner = z.enum(["quote", "journey"]).parse(q.get("owner")),
      id = text.parse(q.get("id")),
      kind = z.enum(["photo", "document"]).parse(q.get("kind"));
    const u = await actor();
    if (owner === "quote") await quoteAccess(id, u, true);
    else await routeAccess(id, u, true);
    await limit("uploads", owner + id, 100);
    const size = Number(req.headers.get("content-length"));
    if (!Number.isInteger(size) || size <= 0 || size > 5 * 1024 * 1024)
      fail(413, "Máximo 5 MB por archivo");
    const name =
      text
        .max(200)
        .parse(decodeURIComponent(req.headers.get("x-file-name") || "archivo"))
        .split(/[\\/]/)
        .pop() || "archivo";
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length !== size) fail(400, "Longitud inválida");
    const mime = bytes
      .subarray(0, 8)
      .equals(Buffer.from("89504e470d0a1a0a", "hex"))
      ? "image/png"
      : bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
        ? "image/jpeg"
        : bytes.subarray(0, 5).toString() === "%PDF-"
          ? "application/pdf"
          : "";
    if (!mime || (kind === "photo" && !mime.startsWith("image/")))
      fail(415, "Adjunta un PNG, JPEG o PDF");
    const key = randomUUID();
    await storage.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: mime,
        Body: bytes,
      }),
    );
    try {
      await transaction(async (c) => {
        const row =
          owner === "quote"
            ? (
                await c.query(
                  "SELECT NOT locked AS open FROM quotes WHERE id=$1 FOR UPDATE",
                  [id],
                )
              ).rows[0]
            : (
                await c.query(
                  "SELECT status<>'Finalizado' AS open FROM journeys WHERE id=$1 FOR UPDATE",
                  [id],
                )
              ).rows[0];
        if (!row?.open) fail(409, "Registro cerrado");
        await c.query(
          "INSERT INTO attachments(id,quote_id,journey_id,name,mime,kind) VALUES($1,$2,$3,$4,$5,$6)",
          [
            key,
            owner === "quote" ? id : null,
            owner === "journey" ? id : null,
            name,
            mime,
            kind,
          ],
        );
      });
    } catch (e) {
      await storage.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
      throw e;
    }
    return Response.json({ url: "/api/files/" + key }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
