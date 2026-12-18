// POST /api/auth/logout : déconnexion.
// Supprime la session en base (révocation immédiate) et efface le cookie.
// Sans session, répond quand même 200 : se déconnecter deux fois n'est pas une erreur.
import { serializeClearedSessionCookie } from "@/lib/auth/cookie";
import { assertSameOrigin, handleRoute } from "@/lib/auth/guards";
import { getSessionFromRequest, invalidateSession } from "@/lib/auth/session";

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  const session = await getSessionFromRequest(request);
  if (session) await invalidateSession(session.id);
  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": serializeClearedSessionCookie() } },
  );
});
