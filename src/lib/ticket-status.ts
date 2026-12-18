export type TicketStatus =
  | "NOUVEAU"
  | "EN_COURS"
  | "EN_ATTENTE"
  | "RESOLU"
  | "CLOTURE";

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
