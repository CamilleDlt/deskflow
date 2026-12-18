// Rôles des utilisateurs de DeskFlow.
// EMPLOYEE : demandeur, crée et suit ses propres tickets.
// AGENT    : technicien, traite la file d'attente.
// ADMIN    : administrateur, gère comptes, catégories et SLA.
export const ROLES = ["EMPLOYEE", "AGENT", "ADMIN"] as const;

export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  EMPLOYEE: "Demandeur",
  AGENT: "Technicien",
  ADMIN: "Admin",
};
