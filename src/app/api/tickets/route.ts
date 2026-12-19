// /api/tickets
//   GET  : liste paginée (?status=EN_COURS&page=2). Un demandeur ne reçoit que
//          ses tickets ; un technicien ou un administrateur, tous.
//   POST : création d'un ticket { title, description, priority, categoryId } ;
//          l'échéance SLA est calculée ici, à partir de la priorité.
import { canSeeAllTickets } from "@/domain/ticket-access";
import { parseTicketListQuery, validateNewTicket } from "@/domain/ticket-input";
import { assertSameOrigin, handleRoute, readJsonBody, requireRole, requireUser } from "@/lib/auth/guards";
import { createTicket, listTickets } from "@/lib/tickets";

export const GET = handleRoute(async (request) => {
  const user = await requireUser(request);
  const params = new URL(request.url).searchParams;
  const query = parseTicketListQuery({ status: params.get("status"), page: params.get("page") });
  const scope = { requesterId: canSeeAllTickets(user.role) ? null : user.id };
  return Response.json(await listTickets(scope, query));
});

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  // Tout utilisateur connecté peut déclarer un incident (EMPLOYEE = rôle minimal).
  const user = await requireRole(request, "EMPLOYEE");

  const result = validateNewTicket(await readJsonBody(request));
  if (!result.ok) {
    return Response.json({ error: "Le ticket contient des erreurs.", fields: result.errors }, { status: 400 });
  }

  const ticket = await createTicket(user.id, result.value);
  if (!ticket) {
    return Response.json(
      { error: "Le ticket contient des erreurs.", fields: { categoryId: "Cette catégorie n'existe pas." } },
      { status: 400 },
    );
  }
  return Response.json({ ticket }, { status: 201 });
});
