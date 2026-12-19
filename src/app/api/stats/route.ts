// GET /api/stats : indicateurs du tableau de bord (ADMIN), sur 14 jours.
import { handleRoute, requireRole } from "@/lib/auth/guards";
import { getDashboard } from "@/lib/stats";

export const GET = handleRoute(async (request) => {
  await requireRole(request, "ADMIN");
  return Response.json(await getDashboard());
});
