// Qui voit quels tickets. Règle centrale de l'incrément 3 :
// un demandeur (EMPLOYEE) ne voit jamais les tickets des autres.
import { hasMinRole, type Role } from "./roles";

// Techniciens et administrateurs voient tous les tickets ;
// un demandeur seulement ceux qu'il a créés.
export function canSeeAllTickets(role: Role): boolean {
  return hasMinRole(role, "AGENT");
}

export function canSeeTicket(user: { id: number; role: Role }, ticket: { requesterId: number }): boolean {
  return canSeeAllTickets(user.role) || ticket.requesterId === user.id;
}
