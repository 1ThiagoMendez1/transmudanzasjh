import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, requireRole, roles, text, type Actor } from "./core";
export const newUser = z.object({
  name: text,
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase()),
  password_raw: z
    .string()
    .min(12)
    .refine((v) => Buffer.byteLength(v) <= 72),
  role: roles,
  status: z.enum(["Activo", "Inactivo"]).default("Activo"),
});
export async function createUser(user: Actor | null, body: unknown) {
  requireRole(user, "administrador");
  const v = newUser.parse(body);
  await db.query(
    "INSERT INTO system_users(name,email,password_hash,role,status) VALUES($1,$2,$3,$4,$5)",
    [v.name, v.email, await bcrypt.hash(v.password_raw, 12), v.role, v.status],
  );
  return { success: true };
}
