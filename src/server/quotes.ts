import { randomBytes } from "node:crypto";
import { z } from "zod";
import {
  db,
  requireRole,
  openPortal,
  quoteAccess,
  limit,
  note,
  text,
  fail,
  type Actor,
} from "./core";
const quote = z.object({
  clientName: text,
  clientPhone: z.string().trim().min(5).max(40),
  clientDocument: z.string().trim().min(3).max(80),
  origin: text,
  destination: text,
  estimatedDate: z.string().max(30).default(""),
  description: note.default(""),
  leadSource: z.string().max(80).default("web"),
});
const statuses = z.enum([
  "Recibida",
  "En Análisis",
  "Cotizada",
  "Aceptada",
  "Rechazada",
  "Finalizada",
]);
const summary = `SELECT data || jsonb_build_object('id',id,'createdAt',created_at,'status',status,'isLocked',locked) AS quote FROM quotes`;
async function detail(id: string) {
  const result = (await db.query(summary + " WHERE id=$1", [id])).rows[0]
    ?.quote;
  if (!result) return null;
  const { rows: messages } = await db.query(
    "SELECT id,text,sender,created_at AS timestamp FROM quote_messages WHERE quote_id=$1 ORDER BY created_at,id",
    [id],
  );
  const { rows: files } = await db.query(
    "SELECT id,kind,name,'/api/files/'||id AS url,created_at AS timestamp FROM attachments WHERE quote_id=$1 ORDER BY created_at,id",
    [id],
  );
  return {
    ...result,
    messages,
    photos: files.filter((f) => f.kind === "photo").map((f) => f.url),
    documents: files.filter((f) => f.kind === "document"),
  };
}
export async function quoteOperation(
  action: string,
  body: Record<string, unknown>,
  user: Actor | null,
) {
  if (action === "quote-create" || action === "quote-manual") {
    if (action === "quote-manual") requireRole(user, "administrador");
    else await limit("public-quotes", "all", 120);
    const value = quote.parse(body);
    const id = "TRANS-" + randomBytes(10).toString("hex").toUpperCase();
    await db.query("INSERT INTO quotes(id,data) VALUES($1,$2)", [id, value]);
    if (action === "quote-create") await openPortal(id);
    return { id, clientDocument: value.clientDocument };
  }
  if (action === "quote-list") {
    requireRole(user, "administrador");
    return (await db.query(summary + " ORDER BY created_at DESC")).rows.map(
      (r) => ({ ...r.quote, photos: [], documents: [], messages: [] }),
    );
  }
  const id = text.parse(body.id);
  if (action === "portal-login") {
    const doc = text.parse(body.clientDocument);
    await limit("portal", id, 30);
    await limit("portal-total", "all", 500);
    const q = (
      await db.query(
        "SELECT locked FROM quotes WHERE id=$1 AND data->>'clientDocument'=$2",
        [id, doc],
      )
    ).rows[0];
    if (!q || q.locked) return null;
    await openPortal(id);
    return detail(id);
  }
  if (action === "quote-detail") {
    await quoteAccess(id, user);
    return detail(id);
  }
  if (action === "quote-message") {
    await quoteAccess(id, user, true);
    const msg = text.max(4000).parse(body.text);
    const r = await db.query(
      "INSERT INTO quote_messages(quote_id,sender,text) SELECT id,$2,$3 FROM quotes WHERE id=$1 AND NOT locked RETURNING id",
      [id, user?.role === "administrador" ? "admin" : "client", msg],
    );
    if (!r.rowCount) fail(409, "Cotización cerrada");
    return true;
  }
  requireRole(user, "administrador");
  if (action === "quote-lock") {
    await db.query("UPDATE quotes SET locked=true WHERE id=$1", [id]);
    return true;
  }
  if (action === "quote-status") {
    const status = statuses.parse(body.status);
    const value = z
      .number()
      .nonnegative()
      .finite()
      .max(1e13)
      .optional()
      .parse(body.value);
    const result = await db.query(
      "UPDATE quotes SET status=$2, locked=locked OR $2 IN ('Rechazada','Finalizada'),data=data||$3::jsonb WHERE id=$1",
      [
        id,
        status,
        JSON.stringify(value === undefined ? {} : { estimatedValue: value }),
      ],
    );
    if (!result.rowCount) fail(404, "Cotización desconocida");
    return true;
  }
  fail(404, "Operación desconocida");
}
