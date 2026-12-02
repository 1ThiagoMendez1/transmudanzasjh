import { operation } from "./api";
export type { JourneyNode } from "@/components/SnakeJourney";
import type { JourneyNode } from "@/components/SnakeJourney";

export interface ActiveJourney {
  id: string;
  driver: string;
  truck: string;
  origin: string;
  destination: string;
  status: string;
  progress: number;
  fund: string;
  spent: string;
  helpers?: string[];
  quoteId?: string;
}

export function getAllActiveJourneys() {
  return operation<ActiveJourney[]>("journey-list");
}
export function getNodesByJourney(id: string) {
  return operation<JourneyNode[]>("journey-nodes", { id });
}
export function createJourney(
  data: Omit<ActiveJourney, "status" | "progress" | "spent">,
) {
  return operation<string>("journey-create", data);
}
export function addExpenseToJourney(
  id: string,
  category: string,
  amount: number,
  description: string,
  photoUrl?: string | null,
) {
  return operation<ActiveJourney>("expense-create", {
    id,
    category,
    amount,
    description,
    photoUrl,
  });
}
export function addServiceToJourney(
  id: string,
  data: {
    destino: string;
    remitente: string;
    destinatario: string;
    fechaRecepcion?: string;
    description: string;
    photoUrl?: string;
    autoGuia: string;
  },
) {
  return operation("journey-service", {
    id,
    label: "Servicio Ext: " + data.destino,
    details: {
      address: data.destino,
      sender: data.remitente,
      receiver: data.destinatario,
      description: data.description,
      photoUrl: data.photoUrl,
    },
  });
}
export function updateJourneyNode(
  id: string,
  nodeId: string,
  changes: unknown,
) {
  return operation("journey-edit", { id, nodeId, changes });
}
export function deleteJourney(id: string) {
  return operation("journey-delete", { id });
}
