import pg from "pg";
import bcrypt from "bcryptjs";
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase(),
  password = process.env.ADMIN_PASSWORD;
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !password ||
  password.length < 12 ||
  Buffer.byteLength(password) > 72
)
  throw Error(
    "Indica ADMIN_EMAIL y ADMIN_PASSWORD (12 caracteres mínimo, 72 bytes máximo).",
  );
const db = new pg.Client();
await db.connect();
try {
  await db.query(
    "INSERT INTO system_users(name,email,password_hash,role) VALUES($1,$2,$3,'administrador')",
    [
      process.env.ADMIN_NAME?.trim() || "Administrador",
      email,
      await bcrypt.hash(password, 12),
    ],
  );
  console.log("Administrador creado");
} finally {
  await db.end();
}
