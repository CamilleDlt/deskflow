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

// Aide au choix de la priorité, affichée sous chaque option du formulaire.
export const PRIORITY_HINTS: Record<Priority, string> = {
  BASSE: "Gêne mineure",
  NORMALE: "Travail ralenti",
  HAUTE: "Travail bloqué",
  CRITIQUE: "Équipe bloquée",
};

export function isPriority(value: unknown): value is Priority {
  return typeof value === "string" && (PRIORITIES as readonly string[]).includes(value);
}
