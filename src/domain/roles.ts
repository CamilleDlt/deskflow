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

// Les rôles sont hiérarchiques : chaque rôle a au moins les droits du précédent.
const ROLE_RANK: Record<Role, number> = { EMPLOYEE: 0, AGENT: 1, ADMIN: 2 };

// Vrai si `role` atteint au moins `minRole` (ex. un ADMIN peut ce que peut un AGENT).
export function hasMinRole(role: Role, minRole: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}
