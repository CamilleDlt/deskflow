// Cycle de vie d'un ticket : qui peut le faire passer d'un statut à un autre.
//
// La machine à états (ticket-status.ts) dit quelles transitions EXISTENT ;
// ce fichier ajoute QUI peut les faire, et quand :
//
//   NOUVEAU    → EN_COURS    technicien      « Prendre en charge »
//   EN_COURS   → EN_ATTENTE  technicien      « Mettre en attente » (attend le demandeur)
//   EN_ATTENTE → EN_COURS    technicien      « Reprendre » ; aussi automatique
//                                            quand le demandeur répond
//   EN_COURS   → RESOLU      technicien      « Marquer résolu »
//   RESOLU     → CLOTURE     demandeur       « Clôturer » (ou un administrateur)
//   RESOLU     → EN_COURS    demandeur       « Rouvrir », dans les 7 jours suivant
//                                            la résolution (ou un technicien)
//
// « Technicien » = rôle AGENT ou ADMIN. Un CLOTURE est définitif.
import { hasMinRole, type Role } from "./roles";
import { canTransition, TICKET_STATUSES, type TicketStatus } from "./ticket-status";

export const REOPEN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export type WorkflowUser = { id: number; role: Role };
export type WorkflowTicket = { status: TicketStatus; requesterId: number; resolvedAt: Date | null };

export type TransitionCheck =
  | { ok: true }
  // 409 : la transition n'existe pas, ou plus (délai dépassé) ; 403 : pas le droit.
  | { ok: false; status: 403 | 409; reason: string };

function isAgent(user: WorkflowUser): boolean {
  return hasMinRole(user.role, "AGENT");
}

function isRequester(user: WorkflowUser, ticket: WorkflowTicket): boolean {
  return ticket.requesterId === user.id;
}

export function reopenDeadline(resolvedAt: Date): Date {
  return new Date(resolvedAt.getTime() + REOPEN_WINDOW_MS);
}

export function checkTransition(
  ticket: WorkflowTicket,
  to: TicketStatus,
  user: WorkflowUser,
  now = new Date(),
): TransitionCheck {
  const from = ticket.status;
  if (!canTransition(from, to)) {
    return { ok: false, status: 409, reason: "Ce changement de statut n'est pas possible." };
  }

  // Clôture : le demandeur confirme la résolution (ou un administrateur).
  if (to === "CLOTURE") {
    return isRequester(user, ticket) || hasMinRole(user.role, "ADMIN")
      ? { ok: true }
      : { ok: false, status: 403, reason: "Seul le demandeur peut clôturer son ticket." };
  }

  // Réouverture d'un ticket résolu : demandeur ou technicien, sous 7 jours.
  if (from === "RESOLU" && to === "EN_COURS") {
    if (!isRequester(user, ticket) && !isAgent(user)) {
      return { ok: false, status: 403, reason: "Vous ne pouvez pas rouvrir ce ticket." };
    }
    if (ticket.resolvedAt && now >= reopenDeadline(ticket.resolvedAt)) {
      return {
        ok: false,
        status: 409,
        reason: "Le délai de réouverture (7 jours) est dépassé : créez un nouveau ticket.",
      };
    }
    return { ok: true };
  }

  // Toutes les autres transitions sont le travail du technicien.
  return isAgent(user)
    ? { ok: true }
    : { ok: false, status: 403, reason: "Seul un technicien peut faire ce changement." };
}

// Transitions que cet utilisateur peut faire maintenant (boutons de l'écran).
export function allowedTransitions(ticket: WorkflowTicket, user: WorkflowUser, now = new Date()): TicketStatus[] {
  return TICKET_STATUSES.filter((to) => checkTransition(ticket, to, user, now).ok);
}

// Libellé du bouton pour chaque transition.
export function transitionLabel(from: TicketStatus, to: TicketStatus): string {
  if (to === "EN_COURS") {
    if (from === "NOUVEAU") return "Prendre en charge";
    if (from === "RESOLU") return "Rouvrir";
    return "Reprendre";
  }
  if (to === "EN_ATTENTE") return "Mettre en attente";
  if (to === "RESOLU") return "Marquer résolu";
  return "Clôturer";
}

// Le demandeur répond à un ticket qui attendait sa réponse : il repart en cours.
export function statusAfterRequesterReply(ticket: WorkflowTicket, authorId: number): TicketStatus | null {
  return ticket.status === "EN_ATTENTE" && ticket.requesterId === authorId ? "EN_COURS" : null;
}

// ---------------------------------------------------------------------------
// Attribution (« M'assigner »)
// ---------------------------------------------------------------------------

// Un technicien s'attribue un ticket ouvert qui n'a pas encore de technicien.
// Le statut ne change pas : « Prendre en charge » reste un geste distinct.
export function checkAssign(
  ticket: { status: TicketStatus; assigneeId: number | null },
  user: WorkflowUser,
): TransitionCheck {
  if (!isAgent(user)) return { ok: false, status: 403, reason: "Seul un technicien peut s'assigner un ticket." };
  if (ticket.status === "RESOLU" || ticket.status === "CLOTURE") {
    return { ok: false, status: 409, reason: "Ce ticket est déjà résolu." };
  }
  if (ticket.assigneeId === user.id) return { ok: false, status: 409, reason: "Ce ticket vous est déjà assigné." };
  if (ticket.assigneeId !== null) {
    return { ok: false, status: 409, reason: "Un autre technicien s'occupe déjà de ce ticket." };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Commentaires et notes internes
// ---------------------------------------------------------------------------

// Une note interne n'est lue et écrite que par les techniciens et administrateurs.
export function canSeeInternalNotes(role: Role): boolean {
  return hasMinRole(role, "AGENT");
}

// Plus aucun échange sur un ticket clôturé.
export function canComment(status: TicketStatus): boolean {
  return status !== "CLOTURE";
}

export const COMMENT_MAX = 5000;

export function validateCommentBody(body: unknown): { ok: true; value: string } | { ok: false; error: string } {
  const text = typeof body === "string" ? body.trim() : "";
  if (text.length === 0) return { ok: false, error: "Le message est vide." };
  if (text.length > COMMENT_MAX) return { ok: false, error: `Le message ne doit pas dépasser ${COMMENT_MAX} caractères.` };
  return { ok: true, value: text };
}
