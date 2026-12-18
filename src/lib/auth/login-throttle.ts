// Accès à la table login_attempts pour la limitation des tentatives.
// Les règles (seuils, fenêtre, remise à zéro) sont dans src/domain/login-throttle.ts.
import { and, eq, gt } from "drizzle-orm";
import { db } from "../../db";
import { loginAttempts } from "../../db/schema";
import {
  checkLoginThrottle,
  LOGIN_WINDOW_MS,
  type ThrottleResult,
} from "../../domain/login-throttle";

// Lit les tentatives récentes de cet email et de cette IP, puis applique les règles.
export async function getLoginThrottle(
  email: string,
  ip: string | null,
  now = new Date(),
): Promise<ThrottleResult> {
  const since = new Date(now.getTime() - LOGIN_WINDOW_MS);
  const columns = { attemptedAt: loginAttempts.attemptedAt, success: loginAttempts.success };

  const byEmail = await db
    .select(columns)
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email), gt(loginAttempts.attemptedAt, since)));

  const byIp = ip
    ? await db
        .select(columns)
        .from(loginAttempts)
        .where(
          and(
            eq(loginAttempts.ip, ip),
            eq(loginAttempts.success, false),
            gt(loginAttempts.attemptedAt, since),
          ),
        )
    : [];

  return checkLoginThrottle(byEmail, byIp, now);
}

export async function recordLoginAttempt(
  email: string,
  ip: string | null,
  success: boolean,
  now = new Date(),
): Promise<void> {
  await db.insert(loginAttempts).values({ email, ip, success, attemptedAt: now });
}
