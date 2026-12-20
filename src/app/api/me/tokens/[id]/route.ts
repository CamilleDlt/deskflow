// DELETE /api/me/tokens/:id : révoquer un de ses jetons → 204.
// 404 si le jeton n'existe pas ou appartient à quelqu'un d'autre.
import { revokeApiToken } from "@/lib/auth/api-tokens";
import { assertSameOrigin, handleRoute, HttpError, requireSession } from "@/lib/auth/guards";

export const DELETE = handleRoute<RouteContext<"/api/me/tokens/[id]">>(async (request, { params }) => {
  assertSameOrigin(request);
  const { user } = await requireSession(request);
  if (!(await revokeApiToken(user.id, (await params).id))) throw new HttpError(404, "Jeton introuvable.");
  return new Response(null, { status: 204 });
});
