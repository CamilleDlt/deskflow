// Données du tableau de bord : lit les tickets utiles et délègue le calcul à
// src/domain/stats.ts (testé sur un jeu de démo fixe).
import { asc, desc, eq, gte, inArray, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import { categories, tickets, users } from "../db/schema";
import { OPEN_STATUSES } from "../domain/queue";
import { computeDashboard, PERIOD_DAYS } from "../domain/stats";

const DAY_MS = 86_400_000;

export async function getDashboard(now = new Date()) {
  // Deux périodes (actuelle et précédente) pour la tendance, plus tous les ouverts.
  const since = new Date(now.getTime() - 2 * PERIOD_DAYS * DAY_MS);
  const [rows, categoryRows, agentRows] = await Promise.all([
    db
      .select({
        categoryId: tickets.categoryId,
        priority: tickets.priority,
        status: tickets.status,
        assigneeId: tickets.assigneeId,
        createdAt: tickets.createdAt,
        resolvedAt: tickets.resolvedAt,
        slaDueAt: tickets.slaDueAt,
        slaPausedAt: tickets.slaPausedAt,
      })
      .from(tickets)
      .where(or(inArray(tickets.status, OPEN_STATUSES), gte(tickets.createdAt, since), gte(tickets.resolvedAt, since))),
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.id)),
    db
      .select({ id: users.id, name: users.name, role: users.role, active: users.active })
      .from(users)
      .where(inArray(users.role, ["AGENT", "ADMIN"]))
      .orderBy(asc(users.name)),
  ]);

  // Techniciens actifs, plus tout compte (admin, ancien technicien) qui a des tickets.
  const assignees = new Set(rows.map((r) => r.assigneeId));
  const technicians = agentRows
    .filter((u) => (u.role === "AGENT" && u.active) || assignees.has(u.id))
    .map(({ id, name }) => ({ id, name }));

  return computeDashboard(rows, categoryRows, technicians, now);
}

const requester = alias(users, "requester");
const assignee = alias(users, "assignee");

// Export CSV : tickets créés pendant la période, du plus récent au plus ancien.
export function listTicketsForExport(now = new Date()) {
  const since = new Date(now.getTime() - PERIOD_DAYS * DAY_MS);
  return db
    .select({
      id: tickets.id,
      title: tickets.title,
      category: categories.name,
      priority: tickets.priority,
      status: tickets.status,
      requester: requester.name,
      assignee: assignee.name,
      createdAt: tickets.createdAt,
      slaDueAt: tickets.slaDueAt,
      resolvedAt: tickets.resolvedAt,
    })
    .from(tickets)
    .innerJoin(categories, eq(categories.id, tickets.categoryId))
    .innerJoin(requester, eq(requester.id, tickets.requesterId))
    .leftJoin(assignee, eq(assignee.id, tickets.assigneeId))
    .where(gte(tickets.createdAt, since))
    .orderBy(desc(tickets.createdAt));
}
