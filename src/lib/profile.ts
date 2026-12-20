// Lecture et écriture du profil de l'utilisateur connecté.
import { eq } from "drizzle-orm";
import { db } from "../db";
import { users } from "../db/schema";
import { hashPassword, verifyPassword } from "./auth/password";
import { invalidateOtherSessions, type ValidSession } from "./auth/session";

export async function getMemberSince(userId: number): Promise<Date> {
  const [row] = await db.select({ createdAt: users.createdAt }).from(users).where(eq(users.id, userId));
  return row.createdAt;
}

export async function checkCurrentPassword(userId: number, password: string): Promise<boolean> {
  const [row] = await db.select({ passwordHash: users.passwordHash }).from(users).where(eq(users.id, userId));
  return verifyPassword(row.passwordHash, password);
}

// Les autres appareils sont déconnectés ; la session en cours continue.
export async function changeOwnPassword(session: ValidSession, newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  await db.update(users).set({ passwordHash }).where(eq(users.id, session.user.id));
  await invalidateOtherSessions(session.user.id, session.id);
}
