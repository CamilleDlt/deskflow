// Gardes des pages (Server Components), équivalents de requireUser /
// requireRole pour les routes API : au lieu de répondre 401/403, elles
// redirigent. C'est la vraie vérification, faite en base à chaque page ;
// proxy.ts n'est qu'un confort.
import { redirect } from "next/navigation";
import { hasMinRole, type Role } from "../../domain/roles";
import { getCurrentUser, type CurrentUser } from "./session";

// Pas de session valide → page de connexion.
export async function requirePageUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

// Rôle insuffisant → accueil (le lien n'apparaît de toute façon pas dans son menu).
export async function requirePageRole(minRole: Role): Promise<CurrentUser> {
  const user = await requirePageUser();
  if (!hasMinRole(user.role, minRole)) redirect("/");
  return user;
}
