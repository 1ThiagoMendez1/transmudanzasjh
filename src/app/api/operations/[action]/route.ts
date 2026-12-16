import { z } from "zod";
import {
  actor,
  requireRole,
  db,
  redis,
  text,
  fail,
  sameOrigin,
  errorResponse,
  closePortal,
  login,
} from "@/server/core";
import { quoteOperation } from "@/server/quotes";
import { journeyOperation } from "@/server/journeys";
import { catalog } from "@/server/catalog";
import { createUser } from "@/server/users";
async function readLimitedText(req: Request, maximum: number) {
  const declared = req.headers.get("content-length");
  if (declared && Number(declared) > maximum) fail(413, "Solicitud demasiado grande");
  const reader = req.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) {
        await reader.cancel();
        fail(413, "Solicitud demasiado grande");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
}
export async function POST(
  req: Request,
  { params }: { params: Promise<{ action: string }> },
) {
  try {
    sameOrigin(req);
    const raw = await readLimitedText(req, 100000);
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      fail(400, "JSON inválido");
    }
    const b = z.record(z.string(), z.unknown()).parse(parsed);
    const { action } = await params;
    const u = await actor();
    let result: unknown;
    if (action === "login")
      result = await login(text.parse(b.email), z.string().parse(b.password));
    else if (action === "portal-logout") {
      await closePortal();
      result = true;
    } else if (action.startsWith("quote-") || action === "portal-login")
      result = await quoteOperation(action, b, u);
    else if (action.startsWith("journey-") || action.startsWith("expense-"))
      result = await journeyOperation(action, b, u);
    else if (action.startsWith("catalog-"))
      result = await catalog(action, b, u);
    else if (action === "users-list") {
      requireRole(u, "administrador");
      result = (
        await db.query(
          "SELECT id,name,email,role,status,created_at FROM system_users ORDER BY created_at DESC",
        )
      ).rows;
    } else if (action === "users-create") result = await createUser(u, b);
    else if (action === "users-delete") {
      const admin = requireRole(u, "administrador");
      if (admin.id === b.id) fail(409, "Cuenta en uso");
      await db.query("DELETE FROM system_users WHERE id=$1", [
        z.string().uuid().parse(b.id),
      ]);
      result = true;
    } else if (action === "chat-send" || action === "chat-list") {
      const me = requireRole(u, "conductor", "administrador");
      if (action === "chat-send")
        await db.query(
          "INSERT INTO dispatch_chat(author,sender,text) VALUES($1,$2,$3)",
          [me.id, me.name, text.max(3000).parse(b.text)],
        );
      result = (
        await db.query(
          'SELECT id,sender,text,author=$1 AS "isMe",created_at AS time FROM (SELECT * FROM dispatch_chat ORDER BY id DESC LIMIT 100) c ORDER BY id',
          [me.id],
        )
      ).rows;
    } else if (action === "report") {
      requireRole(u, "administrador", "contador");
      const cached = await redis.get("report:v1");
      if (cached) result = JSON.parse(cached);
      else {
        result = (
          await db.query(
            "SELECT (SELECT count(*)::int FROM quotes) AS quotes,(SELECT count(*)::int FROM journeys) AS journeys,(SELECT count(*)::int FROM journeys WHERE status='Finalizado') AS completed,(SELECT coalesce(sum(amount),0)::float8 FROM expenses) AS expenses",
          )
        ).rows[0];
        await redis.set("report:v1", JSON.stringify(result), "EX", 15);
      }
    } else if (action === "tracking") {
      const row = (
        await db.query("SELECT status,progress FROM journeys WHERE id=$1", [
          text.parse(b.id),
        ])
      ).rows[0];
      if (!row) fail(404, "Guía no encontrada");
      result = row;
    } else fail(404, "Operación desconocida");
    return Response.json(result ?? null, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
