// Statuts d'un ticket, dans l'ordre du cycle de vie.
export const TICKET_STATUSES = [
  "NOUVEAU",
  "EN_COURS",
  "EN_ATTENTE",
  "RESOLU",
  "CLOTURE",
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  NOUVEAU: "Nouveau",
  EN_COURS: "En cours",
  EN_ATTENTE: "En attente",
  RESOLU: "Résolu",
  CLOTURE: "Clôturé",
};

const transitions: Record<TicketStatus, TicketStatus[]> = {
  NOUVEAU: ["EN_COURS"],
  EN_COURS: ["EN_ATTENTE", "RESOLU"],
  EN_ATTENTE: ["EN_COURS"],
  RESOLU: ["CLOTURE", "EN_COURS"],
  CLOTURE: [],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return transitions[from].includes(to);
}
