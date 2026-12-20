// Sessions de connexion, stockées en base (table sessions).
//
// Cycle de vie :
//   connexion   → createSession() + cookie Set-Cookie     (POST /api/auth/login)
//   chaque page → getCurrentUser() lit le cookie et valide la session en base
//   route API   → getSessionFromRequest() fait de même à partir de la requête
//   déconnexion → invalidateSession() + cookie effacé      (POST /api/auth/logout)
//
// Supprimer la ligne en base suffit à révoquer une session immédiatement,
// ce qu'un JWT (jeton autonome, sans base) ne permet pas.
import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { db } from "../../db";
import { sessions, users } from "../../db/schema";
import type { Role } from "../../domain/roles";
import {
  isSessionExpired,
  sessionExpiresAt,
  shouldRenewSession,
} from "../../domain/session-policy";
import { readCookie, SESSION_COOKIE } from "./cookie";
import { generateToken, hashSecret, parseToken, verifySecret } from "./token";

export type CurrentUser = { id: number; name: string; email: string; role: Role };

export type ValidSession = { id: string; expiresAt: Date; user: CurrentUser };

// ---------------------------------------------------------------------------
// Base de données
// ---------------------------------------------------------------------------

// Crée une session et renvoie le jeton à placer dans le cookie.
// Le jeton complet n'est jamais stocké : seulement l'id et le hash du secret.
export async function createSession(
  userId: number,
  now = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const { id, secret, token } = generateToken();
  const expiresAt = sessionExpiresAt(now);
  await db.insert(sessions).values({
    id,
    userId,
    secretHash: hashSecret(secret),
    createdAt: now,
    expiresAt,
  });
  return { token, expiresAt };
}

// Vérifie un jeton et renvoie la session et son utilisateur, ou null.
// 1. retrouve la session par son id ;
// 2. compare le hash du secret en temps constant ;
// 3. supprime la session si elle a expiré ou si le compte est désactivé ;
// 4. la prolonge de 7 jours s'il lui reste moins de 3 jours.
export async function validateSessionToken(
  token: string,
  now = new Date(),
): Promise<ValidSession | null> {
  const parsed = parseToken(token);
  if (!parsed) return null;

  const [row] = await db
    .select({
      secretHash: sessions.secretHash,
      expiresAt: sessions.expiresAt,
      user: {
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
      },
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(eq(sessions.id, parsed.id))
    .limit(1);

  if (!row) return null;
  if (!verifySecret(parsed.secret, row.secretHash)) return null;

  if (isSessionExpired(row.expiresAt, now) || !row.user.active) {
    await invalidateSession(parsed.id);
    return null;
  }

  let expiresAt = row.expiresAt;
  if (shouldRenewSession(expiresAt, now)) {
    expiresAt = sessionExpiresAt(now);
    await db.update(sessions).set({ expiresAt }).where(eq(sessions.id, parsed.id));
  }

  const { id, name, email, role } = row.user;
  return { id: parsed.id, expiresAt, user: { id, name, email, role } };
}

export async function invalidateSession(sessionId: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

// Déconnecte un utilisateur de ses autres appareils (il change son mot de passe).
export async function invalidateOtherSessions(userId: number, keepSessionId: string): Promise<void> {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)));
}

// ---------------------------------------------------------------------------
// Lecture de la session courante
// ---------------------------------------------------------------------------

// Routes API : lit le cookie dans la requête. Le cookie est écrit par les routes
// via l'en-tête Set-Cookie (voir cookie.ts), sans dépendre de cookies() de Next.js.
export async function getSessionFromRequest(request: Request): Promise<ValidSession | null> {
  const token = readCookie(request.headers.get("cookie"), SESSION_COOKIE);
  return token ? validateSessionToken(token) : null;
}

// Pages et layouts : lit le cookie avec cookies() de Next.js.
// cache() : si le layout et la page l'appellent pendant la même requête,
// la base n'est interrogée qu'une fois.
export const getCurrentSession = cache(async (): Promise<ValidSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? validateSessionToken(token) : null;
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await getCurrentSession())?.user ?? null;
}
