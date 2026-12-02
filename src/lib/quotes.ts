import { operation } from "./api";

export type QuoteStatus =
  | "Recibida"
  | "En Análisis"
  | "Cotizada"
  | "Aceptada"
  | "Rechazada"
  | "Finalizada";

export interface QuoteMessage {
  id: string;
  text: string;
  sender: "client" | "admin";
  timestamp: string;
}

export interface QuoteDocument {
  id: string;
  url: string;
  name: string;
  timestamp: string;
}

export interface WebQuote {
  id: string;

  status: QuoteStatus;
  createdAt: string;
  origin: string;
  destination: string;
  estimatedDate: string;
  description: string;
  photos: string[];
  clientName: string;
  clientDocument: string;
  clientPhone: string;
  adminNotes?: string;
  estimatedValue?: number;

  // New fields for manual quotes / portal
  messages?: QuoteMessage[];
  documents?: QuoteDocument[];
  isLocked?: boolean;
  leadSource?: string;
}

type Contact = Pick<
  WebQuote,
  | "clientName"
  | "clientDocument"
  | "clientPhone"
  | "origin"
  | "destination"
  | "leadSource"
>;
type Receipt = { id: string; clientDocument: string };
export function submitWebQuote(
  data: Contact & Pick<WebQuote, "description" | "photos" | "estimatedDate">,
) {
  return operation<Receipt>("quote-create", data);
}
export function createManualQuote(data: Contact) {
  return operation<Receipt>("quote-manual", data);
}
export function getQuoteByCredentials(id: string, clientDocument: string) {
  return operation<WebQuote | null>("portal-login", { id, clientDocument });
}
export function getQuoteById(id: string) {
  return operation<WebQuote | null>("quote-detail", { id });
}
export function getAllWebQuotes() {
  return operation<WebQuote[]>("quote-list");
}
export function updateQuoteStatus(
  id: string,
  status: QuoteStatus,
  value?: number,
) {
  return operation("quote-status", { id, status, value });
}
export function addQuoteMessage(
  id: string,
  _history: QuoteMessage[],
  message: Pick<QuoteMessage, "text" | "sender">,
) {
  return operation("quote-message", { id, text: message.text });
}
export function lockQuote(id: string) {
  return operation("quote-lock", { id });
}
