import { operation } from "./api";

export interface Driver {
  id?: string;
  name: string;
  document_id: string;
  phone: string;
  license_number: string;
  license_category: string;
  license_expiration: string;
  status?: string;
}

export function getDrivers() {
  return operation<Driver[]>("catalog-list", { collection: "drivers" });
}
export function createDriver(data: Driver) {
  return operation<Driver>("catalog-create", { collection: "drivers", data });
}
export function updateDriver(id: string, data: Partial<Driver>) {
  return operation("catalog-update", { collection: "drivers", id, data });
}
export function deleteDriver(id: string) {
  return operation("catalog-delete", { collection: "drivers", id });
}
