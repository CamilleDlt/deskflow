// Priorités d'un ticket, de la moins urgente à la plus urgente.
// Chaque priorité a sa politique SLA (table sla_policies).
export const PRIORITIES = ["BASSE", "NORMALE", "HAUTE", "CRITIQUE"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABELS: Record<Priority, string> = {
  BASSE: "Basse",
  NORMALE: "Normale",
  HAUTE: "Haute",
  CRITIQUE: "Critique",
};
