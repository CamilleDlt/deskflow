// POST /api/tickets/:id/comments : ajoute un message. Corps : { body, internal? }.
// Une note interne (internal: true) est réservée aux techniciens et
// administrateurs (403 sinon). Quand le demandeur répond à un ticket
// « En attente », le ticket repasse « En cours ».
import { validateCommentBody } from "@/domain/ticket-workflow";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireUser } from "@/lib/auth/guards";
import { parseTicketId } from "@/domain/ticket-input";
import { addTicketComment } from "@/lib/ticket-detail";

export const POST = handleRoute<RouteContext<"/api/tickets/[id]/comments">>(async (request, { params }) => {
  assertSameOrigin(request);
  const user = await requireUser(request);
  const id = parseTicketId((await params).id);
  if (id === null) throw new HttpError(404, "Ticket introuvable.");

  const body = await readJsonBody(request);
  const text = validateCommentBody(body.body);
  if (!text.ok) throw new HttpError(400, text.error);

  const result = await addTicketComment(id, { body: text.value, internal: body.internal === true }, user);
  if (!result.ok) throw new HttpError(result.status, result.reason);
  return Response.json(result.value, { status: 201 });
});
