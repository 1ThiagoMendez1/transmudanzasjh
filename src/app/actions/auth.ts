"use server";
import { actor, login, logout, Failure } from "@/server/core";
import { createUser } from "@/server/users";
export async function loginAction(
  email: string,
  password: string,
): Promise<{ success: boolean; role: string; error?: string }> {
  try {
    return await login(email, password);
  } catch (e) {
    return {
      success: false,
      role: "",
      error: e instanceof Failure ? e.message : "No se pudo iniciar sesión",
    };
  }
}
export async function logoutAction() {
  await logout();
  return { success: true };
}
export async function getSession() {
  return actor();
}
export async function createSystemUserAction(input: {
  name: string;
  email: string;
  password_raw: string;
  role: string;
  status?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    return await createUser(await actor(), input);
  } catch {
    return {
      success: false,
      error:
        "Revisa los permisos, el correo y la contraseña (mínimo 12 caracteres).",
    };
  }
}
