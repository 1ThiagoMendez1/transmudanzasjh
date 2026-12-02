import { operation } from "./api";

export interface StaffMember {
  id?: string;
  name: string;
  role: string;
  phone: string;
  document_id: string;
  status?: string;
}

export function getStaff() {
  return operation<StaffMember[]>("catalog-list", { collection: "staff" });
}
export function createStaffMember(data: StaffMember) {
  return operation<StaffMember>("catalog-create", {
    collection: "staff",
    data,
  });
}
export function updateStaffMember(id: string, data: Partial<StaffMember>) {
  return operation("catalog-update", { collection: "staff", id, data });
}
export function deleteStaffMember(id: string) {
  return operation("catalog-delete", { collection: "staff", id });
}
