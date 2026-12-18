// GET /api/users : liste des comptes, réservée aux administrateurs.
// Première route protégée par rôle : 401 sans session, 403 pour un autre rôle.
// La création et la modification des comptes arrivent à l'incrément 6.
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { handleRoute, requireRole } from "@/lib/auth/guards";

export const GET = handleRoute(async (request) => {
  await requireRole(request, "ADMIN");
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      active: users.active,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.id));
  return Response.json({ users: rows });
});
