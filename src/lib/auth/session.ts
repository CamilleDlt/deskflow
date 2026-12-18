// Sessions de connexion, stockées en base (table sessions).
//
// Cycle de vie :
//   connexion   → createSession() + setSessionCookie()   (route POST /api/auth/login)
//   chaque page → getCurrentUser() lit le cookie et valide la session en base
//   déconnexion → invalidateSession() + deleteSessionCookie()
//
// Supprimer la ligne en base suffit à révoquer une session immédiatement,
// ce qu'un JWT (jeton autonome, sans base) ne permet pas.
import { eq } from "drizzle-orm";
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
import { generateToken, hashSecret, parseToken, verifySecret } from "./token";

export const SESSION_COOKIE = "session_token";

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

// Déconnecte un utilisateur partout (compte désactivé, mot de passe changé).
export async function invalidateUserSessions(userId: number): Promise<void> {
  await db.delete(sessions).where(eq(sessions.userId, userId));
}

// ---------------------------------------------------------------------------
// Cookie (écriture possible seulement dans une route API ou une Server Function)
// ---------------------------------------------------------------------------

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true, // illisible par le JavaScript de la page (protège du vol par XSS)
    secure: process.env.NODE_ENV === "production", // HTTPS uniquement en prod
    sameSite: "lax", // non envoyé par les requêtes POST venant d'autres sites
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// ---------------------------------------------------------------------------
// Lecture de la session courante (pages, layouts, routes API)
// ---------------------------------------------------------------------------

// cache() : si le layout et la page l'appellent pendant la même requête,
// la base n'est interrogée qu'une fois.
export const getCurrentSession = cache(async (): Promise<ValidSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return validateSessionToken(token);
});

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await getCurrentSession())?.user ?? null;
}
