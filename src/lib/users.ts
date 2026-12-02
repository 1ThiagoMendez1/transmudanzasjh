import { operation } from "./api";

export type UserRole = "ayudante" | "conductor" | "administrador" | "contador";
export type UserStatus = "Activo" | "Inactivo";

export interface SystemUser {
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  status?: UserStatus;
  created_at?: string;
}

export function getUsers() {
  return operation<SystemUser[]>("users-list");
}
export function deleteUser(id: string) {
  return operation("users-delete", { id });
}
