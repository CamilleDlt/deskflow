// /api/sla-policies : délais de prise en charge et de résolution par priorité.
// GET   : les quatre politiques (ADMIN).
// PATCH : { policies: [{ priority, takeMinutes, resolveMinutes }] } pour les
//         quatre priorités. S'applique aux tickets créés ensuite.
import { validateSlaPolicies } from "@/domain/admin-input";
import { listSlaPolicies, saveSlaPolicies } from "@/lib/admin";
import { assertSameOrigin, handleRoute, readJsonBody, requireRole } from "@/lib/auth/guards";
import { invalid } from "@/lib/http/responses";

export const GET = handleRoute(async (request) => {
  await requireRole(request, "ADMIN");
  return Response.json({ policies: await listSlaPolicies() });
});

export const PATCH = handleRoute(async (request) => {
  assertSameOrigin(request);
  await requireRole(request, "ADMIN");
  const result = validateSlaPolicies(await readJsonBody(request));
  if (!result.ok) return invalid(result.fields, "Les délais contiennent des erreurs.");
  return Response.json({ policies: await saveSlaPolicies(result.value) });
});
