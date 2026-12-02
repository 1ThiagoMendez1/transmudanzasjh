import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { PoolClient } from "pg";
import {
  db,
  transaction,
  requireRole,
  routeAccess,
  note,
  text,
  money,
  fail,
  type Actor,
} from "./core";
const optionalText = z.string().trim().max(500).optional();
const details = z.object({
  address: optionalText,
  description: note.optional(),
  sender: optionalText,
  receiver: optionalText,
  client: optionalText,
  pickupLocation: optionalText,
  destination: optionalText,
  cargoDetails: optionalText,
  nit: optionalText,
  isCompany: z.boolean().optional(),
  photoUrl: z
    .string()
    .regex(/^\/api\/files\/[a-f\d-]{36}$/)
    .nullish(),
  photosCount: z.number().int().min(0).max(1).optional(),
});
const route = z.object({
  id: text.max(80),
  driver: text,
  truck: text,
  origin: text,
  destination: text,
  fund: z
    .union([
      z.number().int().nonnegative(),
      z
        .string()
        .regex(/^\$?(\d+|\d{1,3}(\.\d{3})+)$/)
        .transform((v) => Number(v.replace(/[$.]/g, ""))),
    ])
    .pipe(z.number().max(999999999999)),
  quoteId: text.nullish(),
  helpers: z.array(text).max(20).default([]),
});
const amountFmt = (n: string) => "$" + Number(n).toLocaleString("es-CO");
function view(row: Record<string, any>) {
  return {
    ...row,
    fund: amountFmt(row.fund),
    spent: amountFmt(row.spent),
    quoteId: row.quote_id,
  };
}
async function addNode(
  c: PoolClient,
  id: string,
  data: Record<string, unknown>,
  nodeId = randomUUID() as string,
) {
  await c.query(
    "INSERT INTO journey_nodes(journey_id,id,data) VALUES($1,$2,$3)",
    [
      id,
      nodeId,
      {
        time: new Date().toLocaleTimeString("es-CO", {
          timeZone: "America/Bogota",
          hour: "2-digit",
          minute: "2-digit",
        }),
        ...data,
      },
    ],
  );
}
async function checkPhoto(
  c: PoolClient,
  id: string,
  url: string | null | undefined,
) {
  if (
    url &&
    !(
      await c.query(
        "SELECT 1 FROM attachments WHERE journey_id=$1 AND id::text=$2",
        [id, url.split("/").pop()],
      )
    ).rowCount
  )
    fail(400, "Archivo inválido");
}
async function lockRoute(c: PoolClient, id: string) {
  const row = (
    await c.query("SELECT status FROM journeys WHERE id=$1 FOR UPDATE", [id])
  ).rows[0];
  if (!row || row.status === "Finalizado") fail(409, "Ruta no disponible");
}
export async function journeyOperation(
  action: string,
  body: Record<string, unknown>,
  user: Actor | null,
) {
  if (action === "journey-list") {
    const u = requireRole(user, "administrador", "contador", "conductor");
    return (
      await db.query(
        "SELECT * FROM journeys WHERE $1 OR driver_id=$2 ORDER BY created_at DESC",
        [u.role !== "conductor", u.id],
      )
    ).rows.map(view);
  }
  if (action === "journey-create") {
    requireRole(user, "administrador");
    const j = route.parse(body);
    return transaction(async (c) => {
      const driver = (
        await c.query(
          "SELECT id FROM system_users WHERE lower(name)=lower($1) AND role='conductor' AND status='Activo'",
          [j.driver],
        )
      ).rows[0];
      if (!driver) fail(400, "Selecciona un conductor con cuenta activa");
      await c.query(
        "INSERT INTO journeys(id,driver_id,driver,truck,origin,destination,fund,helpers,quote_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
        [
          j.id,
          driver.id,
          j.driver,
          j.truck,
          j.origin,
          j.destination,
          j.fund,
          j.helpers,
          j.quoteId,
        ],
      );
      if (
        j.quoteId &&
        !(
          await c.query(
            "UPDATE quotes SET status='Aceptada' WHERE id=$1 AND NOT locked",
            [j.quoteId],
          )
        ).rowCount
      )
        fail(409, "Cotización cerrada");
      await addNode(
        c,
        j.id,
        {
          type: "start",
          label: "Origen",
          status: "completed",
          details: { address: j.origin },
        },
        "1",
      );
      await addNode(
        c,
        j.id,
        { type: "loading", label: "Cargue inicial", status: "current" },
        "2",
      );
      await addNode(
        c,
        j.id,
        {
          type: "delivery",
          label: "Destino",
          time: "Por definir",
          status: "pending",
          isOriginalFinal: true,
          details: { address: j.destination },
        },
        "3",
      );
      return j.id;
    });
  }
  if (action === "expense-list") {
    requireRole(user, "administrador", "contador");
    return (
      await db.query(
        "SELECT *,amount::float8 AS amount,expense_date AS date FROM expenses ORDER BY expense_date DESC",
      )
    ).rows;
  }
  if (action === "expense-create" && !body.id) {
    requireRole(user, "administrador", "contador");
    await db.query(
      "INSERT INTO expenses(amount,category,description) VALUES($1,$2,$3)",
      [
        money.parse(body.amount),
        text.parse(body.category),
        note.parse(body.description),
      ],
    );
    return true;
  }
  const id = text.parse(body.id);
  if (action === "journey-nodes") {
    await routeAccess(id, user);
    return (
      await db.query(
        "SELECT id,data FROM journey_nodes WHERE journey_id=$1 ORDER BY seq",
        [id],
      )
    ).rows.map((r) => ({ ...r.data, id: r.id }));
  }
  if (action === "journey-delete") {
    requireRole(user, "administrador");
    await db.query("DELETE FROM journeys WHERE id=$1", [id]);
    return true;
  }
  if (action === "journey-edit" || action === "journey-service")
    requireRole(user, "administrador");
  await routeAccess(id, user, true);
  return transaction(async (c) => {
    await lockRoute(c, id);
    if (action === "expense-create") {
      const amount = money.parse(body.amount),
        category = text.parse(body.category),
        description = note.parse(body.description);
      const photo = details.shape.photoUrl.parse(body.photoUrl);
      await checkPhoto(c, id, photo);
      await c.query(
        "INSERT INTO expenses(journey_id,amount,description,category) VALUES($1,$2,$3,$4)",
        [id, amount, description, category],
      );
      await addNode(c, id, {
        type: "expense",
        label: category,
        status: "completed",
        details: {
          description,
          amount,
          photoUrl: photo,
          photosCount: photo ? 1 : 0,
        },
      });
      return view(
        (
          await c.query(
            "UPDATE journeys SET spent=spent+$2,fund=fund-$2 WHERE id=$1 RETURNING *",
            [id, amount],
          )
        ).rows[0],
      );
    }
    if (action === "journey-finish") {
      await addNode(c, id, {
        type: "closure",
        status: "completed",
        label: "Ruta finalizada",
      });
      await c.query(
        "UPDATE journeys SET status='Finalizado',progress=100 WHERE id=$1",
        [id],
      );
      return true;
    }
    if (action === "journey-event" || action === "journey-service") {
      const d = details.parse(body.details);
      await checkPhoto(c, id, d.photoUrl);
      const type =
        action === "journey-service"
          ? "delivery"
          : z.enum(["stop", "route_request"]).parse(body.type);
      await addNode(c, id, {
        type,
        status:
          type === "route_request"
            ? "pending_approval"
            : type === "delivery"
              ? "pending"
              : "completed",
        label: text.parse(body.label),
        isExtra: type === "delivery",
        details: { ...d, photosCount: d.photoUrl ? 1 : 0 },
      });
      return true;
    }
    if (action === "journey-edit") {
      const changes = z
        .object({
          label: text.optional(),
          status: z
            .enum([
              "pending",
              "completed",
              "current",
              "rejected",
              "pending_approval",
            ])
            .optional(),
          type: z.literal("delivery").optional(),
          time_str: optionalText,
          is_extra: z.boolean().optional(),
          details: details.optional(),
        })
        .parse(body.changes);
      const node = text.parse(body.nodeId);
      const prev = (
        await c.query(
          "SELECT data FROM journey_nodes WHERE journey_id=$1 AND id=$2",
          [id, node],
        )
      ).rows[0]?.data;
      if (!prev) fail(404, "Evento no disponible");
      if (changes.details?.photoUrl)
        await checkPhoto(c, id, changes.details.photoUrl);
      const { time_str, is_extra, ...rest } = changes;
      const value = {
        ...prev,
        ...rest,
        details: { ...prev.details, ...changes.details },
        time: time_str ?? prev.time,
        isExtra: is_extra ?? prev.isExtra,
      };
      await c.query(
        "UPDATE journey_nodes SET data=$3 WHERE journey_id=$1 AND id=$2",
        [id, node, value],
      );
      return true;
    }
    fail(404, "Operación desconocida");
  });
}
