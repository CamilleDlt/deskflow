// PATCH  /api/categories/:id : renommer { name } (ADMIN).
// DELETE /api/categories/:id : supprimer, seulement si aucun ticket ne l'utilise (409 sinon).
import { validateCategoryName } from "@/domain/admin-input";
import { deleteCategory, renameCategory } from "@/lib/admin";
import { assertSameOrigin, handleRoute, HttpError, readJsonBody, requireRole } from "@/lib/auth/guards";
import { invalid, parseId, refused } from "@/lib/http/responses";

async function categoryId(params: Promise<{ id: string }>): Promise<number> {
  const id = parseId((await params).id);
  if (id === null) throw new HttpError(404, "Catégorie introuvable.");
  return id;
}

export const PATCH = handleRoute<RouteContext<"/api/categories/[id]">>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireRole(request, "ADMIN");
  const id = await categoryId(params);
  const result = validateCategoryName(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields);
  const renamed = await renameCategory(id, result.value.name);
  if (!renamed.ok) return refused(renamed);
  return Response.json({ category: renamed.value });
});

export const DELETE = handleRoute<RouteContext<"/api/categories/[id]">>(async (request, { params }) => {
  assertSameOrigin(request);
  await requireRole(request, "ADMIN");
  const deleted = await deleteCategory(await categoryId(params));
  if (!deleted.ok) return refused(deleted);
  return new Response(null, { status: 204 });
});
