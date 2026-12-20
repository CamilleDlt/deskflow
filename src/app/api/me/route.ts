// PATCH /api/me : modifier son nom et son email { name, email }.
// L'email sert d'identifiant de connexion ; 409 s'il est déjà pris.
// (GET /api/auth/me renvoie l'utilisateur connecté.)
import { validateProfile } from "@/domain/profile-input";
import { updateUser } from "@/lib/admin";
import { assertSameOrigin, handleRoute, readJsonBody, requireSession } from "@/lib/auth/guards";
import { invalid, refused } from "@/lib/http/responses";

export const PATCH = handleRoute(async (request) => {
  assertSameOrigin(request);
  const { user } = await requireSession(request);
  const result = validateProfile(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const updated = await updateUser(user.id, user.id, result.value);
  if (!updated.ok) return refused(updated);
  const { id, name, email, role } = updated.value;
  return Response.json({ user: { id, name, email, role } });
});
