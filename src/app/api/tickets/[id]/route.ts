// GET /api/tickets/:id : détail d'un ticket, ses échanges et son historique.
// 404 si le ticket n'existe pas ou si l'utilisateur n'a pas le droit de le voir.
// Les notes internes sont retirées pour un demandeur.
import { handleRoute, HttpError, requireUser } from "@/lib/auth/guards";
import { parseTicketId } from "@/domain/ticket-input";
import { getTicketDetail } from "@/lib/ticket-detail";

export const GET = handleRoute<RouteContext<"/api/tickets/[id]">>(async (request, { params }) => {
  const user = await requireUser(request);
  const id = parseTicketId((await params).id);
  const ticket = id === null ? null : await getTicketDetail(id, user);
  if (!ticket) throw new HttpError(404, "Ticket introuvable.");
  return Response.json({ ticket });
});
