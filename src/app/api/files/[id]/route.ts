import { GetObjectCommand } from "@aws-sdk/client-s3";
import { z } from "zod";
import {
  actor,
  bucket,
  storage,
  db,
  quoteAccess,
  routeAccess,
  fail,
  errorResponse,
} from "@/server/core";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const id = z
      .string()
      .uuid()
      .parse((await params).id);
    const row = (await db.query("SELECT * FROM attachments WHERE id=$1", [id]))
      .rows[0];
    if (!row) fail(404, "Archivo no disponible");
    const u = await actor();
    if (row.quote_id) await quoteAccess(row.quote_id, u);
    else await routeAccess(row.journey_id, u);
    const data = await storage.send(
      new GetObjectCommand({ Bucket: bucket, Key: id }),
    );
    if (!data.Body) fail(404, "Archivo no disponible");
    return new Response(data.Body.transformToWebStream() as ReadableStream, {
      headers: {
        "Content-Type": row.mime,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
        "Content-Disposition":
          (row.mime === "application/pdf" ? "attachment" : "inline") +
          "; filename*=UTF-8''" +
          encodeURIComponent(row.name),
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
