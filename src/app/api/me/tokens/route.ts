// /api/me/tokens : jetons API de l'utilisateur connecté (session obligatoire).
// GET  : liste, sans les secrets.
// POST : création { name, scope } → 201 avec le jeton complet, visible une seule
//        fois ; 409 au-delà de 10 jetons.
import { MAX_API_TOKENS, validateNewApiToken } from "@/domain/profile-input";
import { createApiToken, listApiTokens } from "@/lib/auth/api-tokens";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireSession } from "@/lib/auth/guards";
import { invalid } from "@/lib/http/responses";

export const GET = handleRoute(async (request) => {
  const { user } = await requireSession(request);
  return Response.json({ tokens: await listApiTokens(user.id) });
});

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  const { user } = await requireSession(request);
  const result = validateNewApiToken(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const created = await createApiToken(user.id, result.value);
  if (!created) throw new HttpError(409, `Vous avez déjà ${MAX_API_TOKENS} jetons. Révoquez-en un d'abord.`);
  return Response.json(
    { token: created.token, info: created.info },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
});
