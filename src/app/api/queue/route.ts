// GET /api/queue : file d'attente des techniciens (AGENT et ADMIN).
// Paramètres : filter = all | unassigned | mine | late, category = id, page.
// Tickets ouverts, retards d'abord, puis par priorité, puis par échéance.
import { parseQueueQuery } from "@/domain/queue";
import { handleRoute, requireRole } from "@/lib/auth/guards";
import { getQueueSummary, listQueue } from "@/lib/queue";

export const GET = handleRoute(async (request) => {
  const user = await requireRole(request, "AGENT");
  const params = new URL(request.url).searchParams;
  const query = parseQueueQuery({
    filter: params.get("filter"),
    category: params.get("category"),
    page: params.get("page"),
  });
  const [list, summary] = await Promise.all([listQueue(query, user.id), getQueueSummary(user.id)]);
  return Response.json({ ...list, summary });
});
