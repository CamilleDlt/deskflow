// /api/categories
// GET  : catégories (tout utilisateur connecté : le formulaire de ticket en a besoin),
//        avec le nombre de tickets ouverts pour l'administrateur.
// POST : ajout { name } (ADMIN) → 201 ; 409 si le nom existe.
import { validateCategoryName } from "@/domain/admin-input";
import { hasMinRole } from "@/domain/roles";
import { createCategory, listCategoriesWithCounts } from "@/lib/admin";
import { assertSameOrigin, handleRoute, readJsonBody, requireRole, requireUser } from "@/lib/auth/guards";
import { invalid, refused } from "@/lib/http/responses";

export const GET = handleRoute(async (request) => {
  const user = await requireUser(request);
  const rows = await listCategoriesWithCounts();
  const admin = hasMinRole(user.role, "ADMIN");
  return Response.json({ categories: admin ? rows : rows.map(({ id, name }) => ({ id, name })) });
});

export const POST = handleRoute(async (request) => {
  assertSameOrigin(request);
  await requireRole(request, "ADMIN");
  const result = validateCategoryName(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const created = await createCategory(result.value.name);
  if (!created.ok) return refused(created);
  return Response.json({ category: created.value }, { status: 201 });
});
