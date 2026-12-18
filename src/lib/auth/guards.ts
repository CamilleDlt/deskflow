// Gardes des routes API : chaque route commence par l'une d'elles.
// Le serveur vérifie tout : masquer un bouton dans l'interface ne suffit jamais.
//
//   export const GET = handleRoute(async (request) => {
//     const user = await requireRole(request, "ADMIN"); // 401 ou 403 sinon
//     ...
//   });
import { hasMinRole, type Role } from "../../domain/roles";
import { isSameOrigin } from "../http/request";
import { getSessionFromRequest, type CurrentUser } from "./session";

// Erreur HTTP prévue (401, 403, 429…), transformée en réponse JSON
// { error: "message" } par handleRoute().
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
  }
}

// 401 : aucune session valide (pas de cookie, jeton faux, session expirée).
export async function requireUser(request: Request): Promise<CurrentUser> {
  const session = await getSessionFromRequest(request);
  if (!session) throw new HttpError(401, "Vous devez être connecté.");
  return session.user;
}

// 403 : connecté, mais rôle insuffisant (les rôles sont hiérarchiques).
export async function requireRole(request: Request, minRole: Role): Promise<CurrentUser> {
  const user = await requireUser(request);
  if (!hasMinRole(user.role, minRole)) {
    throw new HttpError(403, "Vous n'avez pas les droits nécessaires.");
  }
  return user;
}

// 403 : requête qui modifie des données, envoyée depuis un autre site (CSRF).
export function assertSameOrigin(request: Request): void {
  if (!isSameOrigin(request)) throw new HttpError(403, "Requête d'origine non autorisée.");
}

type RouteHandler<C> = (request: Request, context: C) => Promise<Response>;

// Enveloppe une route : une HttpError devient une réponse JSON avec son code ;
// toute autre erreur est un bug, renvoyé en 500 sans détail.
export function handleRoute<C = unknown>(handler: RouteHandler<C>): RouteHandler<C> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json({ error: error.message }, { status: error.status, headers: error.headers });
      }
      console.error(error);
      return Response.json({ error: "Erreur interne du serveur." }, { status: 500 });
    }
  };
}

// Lit le corps JSON d'une requête ; 400 s'il est absent ou invalide.
export async function readJsonBody(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) {
      return body as Record<string, unknown>;
    }
  } catch {
    // corps absent ou JSON invalide : traité ci-dessous
  }
  throw new HttpError(400, "Corps de requête JSON attendu.");
}
