// POST /api/tickets/:id/assign : « M'assigner ». Le technicien connecté devient
// le technicien du ticket ; le statut ne change pas.
// 403 pour un demandeur ; 409 si le ticket est résolu ou déjà assigné.
import { parseTicketId } from "@/domain/ticket-input";
import { assertSameOrigin, handleRoute, HttpError, requireRole } from "@/lib/auth/guards";
import { assignTicketToSelf } from "@/lib/ticket-detail";

export const POST = handleRoute<RouteContext<"/api/tickets/[id]/assign">>(async (request, { params }) => {
  assertSameOrigin(request);
  const user = await requireRole(request, "AGENT");
  const id = parseTicketId((await params).id);
  if (id === null) throw new HttpError(404, "Ticket introuvable.");

  const result = await assignTicketToSelf(id, user);
  if (!result.ok) throw new HttpError(result.status, result.reason);
  return Response.json({ ticket: result.value });
});
