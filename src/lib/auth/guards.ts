// Gardes des routes API : chaque route commence par l'une d'elles.
// Le serveur vérifie tout : masquer un bouton dans l'interface ne suffit jamais.
//
//   export const GET = handleRoute(async (request) => {
//     const user = await requireRole(request, "ADMIN"); // 401 ou 403 sinon
//     ...
//   });
import { hasMinRole, type Role } from "../../domain/roles";
import { isReadOnlyMethod, isSameOrigin, readBearerToken } from "../http/request";
import { verifyApiToken } from "./api-tokens";
import { getSessionFromRequest, type CurrentUser, type ValidSession } from "./session";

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

// Qui fait la requête ? Deux moyens de le prouver :
// - un jeton API (Authorization: Bearer dfk_…), pour un script ou un outil ;
// - le cookie de session, pour le navigateur.
// Si un jeton est envoyé, lui seul compte : un jeton refusé ne retombe jamais
// sur le cookie (sinon le contrôle d'origine pourrait être contourné).
//
// 401 : aucune preuve valide. 403 : jeton en lecture seule qui tente d'écrire.
export async function requireUser(request: Request): Promise<CurrentUser> {
  const token = readBearerToken(request.headers);
  if (token === null) return (await requireSession(request)).user;

  const verified = await verifyApiToken(token);
  if (!verified) {
    throw new HttpError(401, "Jeton API invalide ou révoqué.", { "WWW-Authenticate": "Bearer" });
  }
  if (verified.scope === "READ" && !isReadOnlyMethod(request.method)) {
    throw new HttpError(403, "Ce jeton API est en lecture seule.");
  }
  return verified.user;
}

// Actions sensibles (mot de passe, profil, jetons, comptes) : session du
// navigateur obligatoire. Un jeton volé ne peut donc ni créer d'autres jetons,
// ni changer un mot de passe pour s'installer durablement.
export async function requireSession(request: Request): Promise<ValidSession> {
  if (readBearerToken(request.headers) !== null) {
    throw new HttpError(403, "Action impossible avec un jeton API : connectez-vous à DeskFlow.");
  }
  const session = await getSessionFromRequest(request);
  if (!session) throw new HttpError(401, "Vous devez être connecté.");
  return session;
}

// 403 : connecté, mais rôle insuffisant (les rôles sont hiérarchiques).
export async function requireRole(request: Request, minRole: Role): Promise<CurrentUser> {
  return checkRole(await requireUser(request), minRole);
}

// Même contrôle, mais refuse les jetons API.
export async function requireSessionRole(request: Request, minRole: Role): Promise<CurrentUser> {
  return checkRole((await requireSession(request)).user, minRole);
}

function checkRole(user: CurrentUser, minRole: Role): CurrentUser {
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
