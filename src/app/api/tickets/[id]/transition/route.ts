// POST /api/tickets/:id/transition : changement de statut. Corps : { to }.
// Refus : 409 si la transition n'existe pas (machine à états) ou si le délai
// de réouverture est passé ; 403 si le rôle ne permet pas cette transition.
import { TICKET_STATUSES, type TicketStatus } from "@/domain/ticket-status";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireUser } from "@/lib/auth/guards";
import { parseTicketId } from "@/domain/ticket-input";
import { changeTicketStatus } from "@/lib/ticket-detail";

export const POST = handleRoute<RouteContext<"/api/tickets/[id]/transition">>(async (request, { params }) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const id = parseTicketId((await params).id);
  if (id === null) throw new HttpError(404, "Ticket introuvable.");

  const { to } = await readJsonBody(request);
  if (typeof to !== "string" || !(TICKET_STATUSES as readonly string[]).includes(to)) {
    throw new HttpError(400, "Statut cible inconnu.");
  }

  const result = await changeTicketStatus(id, to as TicketStatus, user);
  if (!result.ok) throw new HttpError(result.status, result.reason);
  return Response.json({ ticket: result.value });
});
