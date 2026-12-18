// GET /api/auth/me : utilisateur connecté, ou 401.
import { handleRoute, requireUser } from "@/lib/auth/guards";

export const GET = handleRoute(async (request) => {
  const user = await requireUser(request);
  return Response.json({ user });
});
