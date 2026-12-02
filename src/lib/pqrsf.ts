import { operation } from "./api";

export type PqrsfStatus = "Pendiente" | "En Revisión" | "Resuelto";
export type TipoServicio =
  | "Mudanza residencial"
  | "Mudanza empresarial"
  | "Transporte de vehículos"
  | "Envío nacional"
  | "Otro";
export type TipoSolicitud =
  | "Petición (solicitud de información o servicio)"
  | "Queja (inconformidad con la atención recibida)"
  | "Reclamo (el servicio no se cumplió o se cumplió mal)"
  | "Felicitación (reconocimiento a nuestro equipo o servicio)";

export interface PqrsfDocument {
  id?: string;
  created_at?: string;
  nombre: string;
  correo: string;
  telefono: string;
  fecha_servicio: string;
  tipo_servicio: string;
  tipo_solicitud: string;
  puntualidad: number;
  cuidado: number;
  amabilidad: number;
  seguridad: number;
  agilidad: number;
  mensaje: string;
  estado?: PqrsfStatus;
}

export function getAllPqrsf() {
  return operation<PqrsfDocument[]>("catalog-list", { collection: "pqrsf" });
}
export async function submitPqrsf(
  data: Omit<PqrsfDocument, "id" | "created_at" | "estado">,
) {
  return (
    await operation<{ id: string }>("catalog-create", {
      collection: "pqrsf",
      data,
    })
  ).id;
}
export function updatePqrsfStatus(id: string, estado: PqrsfStatus) {
  return operation("catalog-update", {
    collection: "pqrsf",
    id,
    data: { estado },
  });
}
