import { operation } from "./api";

export interface Expense {
  id?: string;
  journey_id?: string;
  amount: number;
  description: string;
  category: string;
  expense_date?: string;
}

export function getExpenses() {
  return operation<Expense[]>("expense-list");
}
export function createExpense(data: Expense) {
  return operation("expense-create", { ...data, id: data.journey_id });
}
