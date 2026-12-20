// /api/users : comptes, réservé aux administrateurs.
// GET  : liste des comptes (sans les hash de mot de passe).
// POST : création { name, email, role, password } → 201 ; 409 si l'email existe.
// La création demande une session : elle est refusée avec un jeton API.
// Pas d'email d'invitation : l'administrateur communique lui-même le mot de passe.
import { validateNewUser } from "@/domain/admin-input";
import { createUser, listUsers } from "@/lib/admin";
import { assertSameOrigin, handleRoute, readJsonBody, requireRole, requireSessionRole } from "@/lib/auth/guards";
import { invalid, refused } from "@/lib/http/responses";

export const GET = handleRoute(async (request) => {
  await requireRole(request, "ADMIN");
  return Response.json({ users: await listUsers() });
});

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  await requireSessionRole(request, "ADMIN");
  const result = validateNewUser(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const created = await createUser(result.value);
  if (!created.ok) return refused(created);
  return Response.json({ user: created.value }, { status: 201 });
});
