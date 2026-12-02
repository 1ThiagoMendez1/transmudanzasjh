import { z } from "zod";
import { db, note, text, requireRole, limit, fail, type Actor } from "./core";
const optional = z.string().max(500).optional(),
  rating = z.number().int().min(1).max(5);
const schemas = {
  drivers: z.object({
    name: text,
    document_id: text,
    phone: text,
    license_number: text,
    license_category: text,
    license_expiration: text,
    status: optional,
  }),
  fleet: z.object({
    plate: text,
    brand: text,
    model: text,
    type: text,
    capacity_kg: z.coerce.number().nonnegative(),
    status: optional,
  }),
  staff: z.object({
    name: text,
    role: text,
    phone: text,
    document_id: text,
    status: optional,
  }),
  warehouse: z.object({
    guideNumber: text,
    client: text,
    clientPhone: optional,
    clientEmail: optional,
    clientDoc: optional,
    items: text,
    space: text,
    entry: text,
    exitEstimated: optional,
    status: text,
    location: optional,
    supervisor: optional,
    monthlyRate: optional,
    insuranceValue: optional,
    inventoryDetails: z
      .array(
        z.object({ name: text, qty: z.number().int().positive(), state: text }),
      )
      .max(500),
  }),
  pqrsf: z.object({
    nombre: text,
    correo: z.string().email(),
    telefono: text,
    fecha_servicio: text,
    tipo_servicio: text,
    tipo_solicitud: text,
    puntualidad: rating,
    cuidado: rating,
    amabilidad: rating,
    seguridad: rating,
    agilidad: rating,
    mensaje: note,
  }),
};
export async function catalog(
  action: string,
  b: Record<string, unknown>,
  u: Actor | null,
) {
  const name = z
    .enum(["drivers", "fleet", "warehouse", "staff", "pqrsf"])
    .parse(b.collection);
  if (name === "pqrsf" && action === "catalog-create")
    await limit("pqrsf", "all", 120);
  else requireRole(u, "administrador");
  if (action === "catalog-list")
    return (
      await db.query(
        "SELECT id,data,created_at FROM catalog_records WHERE collection=$1 ORDER BY created_at DESC",
        [name],
      )
    ).rows.map((r) => ({ ...r.data, id: r.id, created_at: r.created_at }));
  if (action === "catalog-create") {
    const data = schemas[name].parse(b.data);
    if (name === "pqrsf") Object.assign(data, { estado: "Pendiente" });
    const row = (
      await db.query(
        "INSERT INTO catalog_records(collection,data) VALUES($1,$2) RETURNING id,created_at",
        [name, data],
      )
    ).rows[0];
    return { ...data, ...row };
  }
  const id = z.string().uuid().parse(b.id);
  if (action === "catalog-update") {
    const value =
      name === "pqrsf"
        ? z
            .object({
              estado: z.enum(["Pendiente", "En Revisión", "Resuelto"]),
            })
            .parse(b.data)
        : schemas[name].partial().parse(b.data);
    if (
      !(
        await db.query(
          "UPDATE catalog_records SET data=data||$3 WHERE collection=$1 AND id=$2",
          [name, id, value],
        )
      ).rowCount
    )
      fail(404, "Registro no disponible");
    return true;
  }
  if (action === "catalog-delete") {
    await db.query(
      "DELETE FROM catalog_records WHERE collection=$1 AND id=$2",
      [name, id],
    );
    return true;
  }
  fail(404, "Operación desconocida");
}
