// Écritures de l'écran « Administration » : comptes, catégories, délais SLA.
// Les règles (validation, protections) viennent de src/domain/admin-input.ts.
import { asc, count, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import { apiTokens, categories, sessions, slaPolicies, tickets, users } from "../db/schema";
import { checkSelfUpdate, type NewUserInput, type SlaPolicyInput, type UserUpdate } from "../domain/admin-input";
import { PRIORITIES } from "../domain/priorities";
import { OPEN_STATUSES } from "../domain/queue";
import { hashPassword } from "./auth/password";

export type ActionResult<T> = { ok: true; value: T } | { ok: false; status: 404 | 409; reason: string; field?: string };

// Violation d'une contrainte d'unicité PostgreSQL (code 23505), éventuellement
// enveloppée par Drizzle.
function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

const publicUser = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  active: users.active,
  createdAt: users.createdAt,
};
export type AdminUser = { id: number; name: string; email: string; role: "EMPLOYEE" | "AGENT" | "ADMIN"; active: boolean; createdAt: Date };

export function listUsers(): Promise<AdminUser[]> {
  return db.select(publicUser).from(users).orderBy(asc(users.id));
}

const EMAIL_TAKEN = { ok: false, status: 409, reason: "Un compte existe déjà avec cet email.", field: "email" } as const;

export async function createUser(input: NewUserInput): Promise<ActionResult<AdminUser>> {
  try {
    const [user] = await db
      .insert(users)
      .values({ name: input.name, email: input.email, role: input.role, passwordHash: await hashPassword(input.password) })
      .returning(publicUser);
    return { ok: true, value: user };
  } catch (error) {
    if (isUniqueViolation(error)) return EMAIL_TAKEN;
    throw error;
  }
}

// Désactiver un compte ou changer son mot de passe le déconnecte partout et
// révoque ses jetons API : plus aucun accès ouvert avant ne fonctionne.
export async function updateUser(actorId: number, id: number, update: UserUpdate): Promise<ActionResult<AdminUser>> {
  const refusal = checkSelfUpdate(actorId, id, update);
  if (refusal) return { ok: false, status: 409, reason: refusal };

  const { password, ...fields } = update;
  const changes: Partial<typeof users.$inferInsert> = { ...fields };
  if (password) changes.passwordHash = await hashPassword(password);

  try {
    return await db.transaction(async (tx) => {
      const [user] =
        Object.keys(changes).length > 0
          ? await tx.update(users).set(changes).where(eq(users.id, id)).returning(publicUser)
          : await tx.select(publicUser).from(users).where(eq(users.id, id));
      if (!user) return { ok: false, status: 404, reason: "Compte introuvable." } as const;
      if (update.active === false || password) {
        await tx.delete(sessions).where(eq(sessions.userId, id));
        await tx.delete(apiTokens).where(eq(apiTokens.userId, id));
      }
      return { ok: true, value: user } as const;
    });
  } catch (error) {
    if (isUniqueViolation(error)) return EMAIL_TAKEN;
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Catégories
// ---------------------------------------------------------------------------

export type AdminCategory = { id: number; name: string; open: number; total: number };

export async function listCategoriesWithCounts(): Promise<AdminCategory[]> {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      open: sql<number>`count(${tickets.id}) filter (where ${inArray(tickets.status, OPEN_STATUSES)})`.mapWith(Number),
      total: count(tickets.id),
    })
    .from(categories)
    .leftJoin(tickets, eq(tickets.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.id));
}

const NAME_TAKEN = { ok: false, status: 409, reason: "Cette catégorie existe déjà.", field: "name" } as const;

export async function createCategory(name: string): Promise<ActionResult<{ id: number; name: string }>> {
  try {
    const [category] = await db.insert(categories).values({ name }).returning({ id: categories.id, name: categories.name });
    return { ok: true, value: category };
  } catch (error) {
    if (isUniqueViolation(error)) return NAME_TAKEN;
    throw error;
  }
}

export async function renameCategory(id: number, name: string): Promise<ActionResult<{ id: number; name: string }>> {
  try {
    const [category] = await db
      .update(categories)
      .set({ name })
      .where(eq(categories.id, id))
      .returning({ id: categories.id, name: categories.name });
    return category ? { ok: true, value: category } : { ok: false, status: 404, reason: "Catégorie introuvable." };
  } catch (error) {
    if (isUniqueViolation(error)) return NAME_TAKEN;
    throw error;
  }
}

// Suppression possible seulement si aucun ticket n'utilise la catégorie :
// on ne perd jamais le classement d'un ticket existant.
export async function deleteCategory(id: number): Promise<ActionResult<null>> {
  return db.transaction(async (tx) => {
    const [{ used }] = await tx.select({ used: count() }).from(tickets).where(eq(tickets.categoryId, id));
    if (used > 0) {
      return { ok: false, status: 409, reason: `Catégorie utilisée par ${used} ticket${used > 1 ? "s" : ""} : impossible de la supprimer.` } as const;
    }
    const deleted = await tx.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id });
    return deleted.length > 0 ? ({ ok: true, value: null } as const) : ({ ok: false, status: 404, reason: "Catégorie introuvable." } as const);
  });
}

// ---------------------------------------------------------------------------
// Délais SLA
// ---------------------------------------------------------------------------

export async function listSlaPolicies() {
  const rows = await db.select().from(slaPolicies);
  // Ordre d'affichage : Critique en tête.
  return [...PRIORITIES].reverse().flatMap((p) => rows.filter((r) => r.priority === p));
}

// Les nouveaux délais s'appliquent aux tickets créés ensuite : les échéances
// déjà calculées ne bougent pas.
export async function saveSlaPolicies(policies: SlaPolicyInput[]) {
  await db.transaction(async (tx) => {
    for (const p of policies) {
      await tx
        .insert(slaPolicies)
        .values(p)
        .onConflictDoUpdate({
          target: slaPolicies.priority,
          set: { takeMinutes: p.takeMinutes, resolveMinutes: p.resolveMinutes },
        });
    }
  });
  return listSlaPolicies();
}

