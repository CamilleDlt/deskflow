// PATCH /api/users/:id : modifier un compte (nom, email, rôle, actif, mot de passe).
// Désactiver un compte ou changer son mot de passe supprime ses sessions et ses
// jetons API : il perd l'accès immédiatement. Refusé avec un jeton API. Un administrateur ne peut ni se désactiver
// ni se retirer son rôle (409).
import { validateUserUpdate } from "@/domain/admin-input";
import { updateUser } from "@/lib/admin";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireSessionRole } from "@/lib/auth/guards";
import { invalid, parseId, refused } from "@/lib/http/responses";

export const PATCH = handleRoute<RouteContext<"/api/users/[id]">>(async (request, { params }) => {
  assertSameOrigin(request);
  const admin = await requireSessionRole(request, "ADMIN");
  const id = parseId((await params).id);
  if (id === null) throw new HttpError(404, "Compte introuvable.");
  const result = validateUserUpdate(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const updated = await updateUser(admin.id, id, result.value);
  if (!updated.ok) return refused(updated);
  return Response.json({ user: updated.value });
});
