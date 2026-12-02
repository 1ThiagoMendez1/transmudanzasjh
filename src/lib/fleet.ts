import { operation } from "./api";

export interface FleetVehicle {
  id?: string;
  plate: string;
  brand: string;
  model: string;
  type: string;
  capacity_kg: number;
  status?: string;
}

export function getFleet() {
  return operation<FleetVehicle[]>("catalog-list", { collection: "fleet" });
}
export function createFleetVehicle(data: FleetVehicle) {
  return operation<FleetVehicle>("catalog-create", {
    collection: "fleet",
    data,
  });
}
export function updateFleetVehicle(id: string, data: Partial<FleetVehicle>) {
  return operation("catalog-update", { collection: "fleet", id, data });
}
export function deleteFleetVehicle(id: string) {
  return operation("catalog-delete", { collection: "fleet", id });
}
