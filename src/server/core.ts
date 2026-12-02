import "server-only";
import { Pool, type PoolClient } from "pg";
import Redis from "ioredis";
import { S3Client } from "@aws-sdk/client-s3";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { randomUUID, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
export const db = new Pool({ max: 8, connectionTimeoutMillis: 3000 });
db.on("error", (error) =>
  console.error("Idle database connection closed", error.name),
);
export const redis = new Redis(process.env.REDIS_URL || "redis://redis:6379", {
  lazyConnect: true,
  maxRetriesPerRequest: 1,
});
export const storage = new S3Client({
  region: "us-east-1",
  endpoint: process.env.S3_ENDPOINT,
  forcePathStyle: true,
  maxAttempts: 2,
});
export const bucket = "evidencias";
export const text = z.string().trim().min(1).max(500);
export const note = z.string().trim().max(6000);
export const money = z.number().int().positive().max(999999999999);
export const roles = z.enum([
  "administrador",
  "conductor",
  "ayudante",
  "contador",
]);
export type Actor = {
  id: string;
  name: string;
  email: string;
  role: z.infer<typeof roles>;
};
export class Failure extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(status: number, message: string): never {
  throw new Failure(status, message);
}
export async function transaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(c);
    await c.query("COMMIT");
    return result;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === "true",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 28800,
};
function key() {
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32)
    throw Error("SESSION_SECRET");
  return new TextEncoder().encode(process.env.SESSION_SECRET);
}
export async function limit(scope: string, identity: string, maximum: number) {
  const k =
    "limit:" +
    scope +
    ":" +
    createHash("sha256").update(identity).digest("hex");
  const count = await redis.eval(
    "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],300) end; return n",
    1,
    k,
  );
  if (Number(count) > maximum)
    fail(429, "Demasiados intentos. Intenta de nuevo más tarde.");
}
export async function login(email: string, password: string) {
  const normalized = z
    .string()
    .trim()
    .email()
    .max(254)
    .parse(email)
    .toLowerCase();
  z.string().min(1).max(128).parse(password);
  await limit("login", normalized, 20);
  await limit("login-total", "all", 500);
  const user = (
    await db.query(
      "SELECT * FROM system_users WHERE email=$1 AND status='Activo'",
      [normalized],
    )
  ).rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    fail(401, "Credenciales inválidas");
  const sid = randomUUID();
  const token = await new SignJWT({ role: user.role })
    .setSubject(user.id)
    .setJti(sid)
    .setAudience("staff")
    .setExpirationTime("8h")
    .setProtectedHeader({ alg: "HS256" })
    .sign(key());
  await redis.set("session:" + sid, user.id, "EX", 28800);
  (await cookies()).set("auth_token", token, cookieOptions);
  return { success: true, role: user.role as string };
}
async function claims() {
  const token = (await cookies()).get("auth_token")?.value;
  if (!token) return null;
  try {
    return (
      await jwtVerify(token, key(), {
        audience: "staff",
        algorithms: ["HS256"],
      })
    ).payload;
  } catch {
    return null;
  }
}
export async function logout() {
  const p = await claims();
  if (p?.jti) await redis.del("session:" + p.jti);
  (await cookies()).delete("auth_token");
}
export async function actor(): Promise<Actor | null> {
  const p = await claims();
  if (!p?.jti || (await redis.get("session:" + p.jti)) !== p.sub) return null;
  return (
    (
      await db.query<Actor>(
        "SELECT id,name,email,role FROM system_users WHERE id=$1 AND status='Activo' AND role=$2",
        [p.sub, p.role],
      )
    ).rows[0] || null
  );
}
export function requireRole(
  user: Actor | null,
  ...allowed: Actor["role"][]
): Actor {
  if (!user) fail(401, "Inicia sesión");
  if (!allowed.includes(user.role)) fail(403, "Permiso insuficiente");
  return user;
}
export async function openPortal(id: string) {
  const jar = await cookies();
  const old = jar.get("quote_session")?.value;
  if (old) await redis.del("portal:" + old);
  const sid = randomUUID();
  await redis.set("portal:" + sid, id, "EX", 28800);
  jar.set("quote_session", sid, cookieOptions);
}
export async function portalId() {
  const sid = (await cookies()).get("quote_session")?.value;
  return sid ? redis.get("portal:" + sid) : null;
}
export async function closePortal() {
  const jar = await cookies();
  const sid = jar.get("quote_session")?.value;
  if (sid) await redis.del("portal:" + sid);
  jar.delete("quote_session");
}
export async function quoteAccess(
  id: string,
  user: Actor | null,
  write = false,
) {
  const row = (await db.query("SELECT id,locked FROM quotes WHERE id=$1", [id]))
    .rows[0];
  if (
    !row ||
    (user?.role !== "administrador" &&
      ((await portalId()) !== id || row.locked))
  )
    fail(404, "Cotización no disponible");
  if (write && row.locked) fail(409, "Cotización cerrada");
}
export async function routeAccess(
  id: string,
  user: Actor | null,
  write = false,
) {
  const u = requireRole(
    user,
    ...(write
      ? (["administrador", "conductor"] as const)
      : (["administrador", "contador", "conductor"] as const)),
  );
  const row = (
    await db.query(
      "SELECT * FROM journeys WHERE id=$1 AND ($2 OR driver_id=$3)",
      [id, u.role !== "conductor", u.id],
    )
  ).rows[0];
  if (!row) fail(404, "Ruta no disponible");
  if (write && row.status === "Finalizado") fail(409, "Ruta finalizada");
  return row;
}
export function sameOrigin(req: Request) {
  if (req.headers.get("origin") !== process.env.APP_URL)
    fail(403, "Origen inválido");
}
export function errorResponse(e: unknown) {
  if (e instanceof z.ZodError)
    return Response.json(
      {
        error: "Datos inválidos",
        fields: e.issues.map((i) => i.path.join(".")),
      },
      { status: 400 },
    );
  if (e instanceof Failure)
    return Response.json({ error: e.message }, { status: e.status });
  const code = (e as { code?: string })?.code;
  if (code === "23505" || code === "23503")
    return Response.json(
      { error: "Registro duplicado o relacionado con otra operación" },
      { status: 409 },
    );
  console.error(
    "Operation failed",
    code || (e instanceof Error ? e.name : "unknown"),
  );
  return Response.json({ error: "Error interno" }, { status: 500 });
}
