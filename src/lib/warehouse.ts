import { operation } from "./api";

export interface InventoryItemDetail {
  name: string;
  qty: number;
  state: string;
}

export interface InventoryItem {
  id: string;
  guideNumber: string;
  client: string;
  clientPhone: string;
  clientEmail: string;
  clientDoc: string;
  items: string;
  space: string;
  entry: string;
  exitEstimated: string;
  status: string;
  location: string;
  supervisor: string;
  monthlyRate: string;
  insuranceValue: string;
  inventoryDetails: InventoryItemDetail[];
  created_at?: string;
}

export function getInventory() {
  return operation<InventoryItem[]>("catalog-list", {
    collection: "warehouse",
  });
}
export function createInventoryItem(data: Omit<InventoryItem, "id">) {
  return operation<InventoryItem>("catalog-create", {
    collection: "warehouse",
    data,
  });
}
