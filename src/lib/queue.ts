// Requêtes de la file d'attente des techniciens. Les règles (filtres, ordre,
// définition d'un retard) viennent de src/domain/queue.ts et sla.ts.
import { and, asc, count, desc, eq, inArray, isNull, lt, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import { categories, tickets, users } from "../db/schema";
import { OPEN_STATUSES, type QueueQuery } from "../domain/queue";
import type { Priority } from "../domain/priorities";
import { PAGE_SIZE } from "../domain/ticket-input";
import type { TicketStatus } from "../domain/ticket-status";

const assignee = alias(users, "assignee");

const isOpen = inArray(tickets.status, OPEN_STATUSES);

// Même définition que isLate() : ouvert, délai non suspendu, échéance passée.
function lateCondition(now: Date): SQL {
  return and(isOpen, isNull(tickets.slaPausedAt), lt(tickets.slaDueAt, now))!;
}

function filterCondition(query: QueueQuery, viewerId: number, now: Date): SQL | undefined {
  switch (query.filter) {
    case "unassigned":
      return isNull(tickets.assigneeId);
    case "mine":
      return eq(tickets.assigneeId, viewerId);
    case "late":
      return lateCondition(now);
    default:
      return undefined;
  }
}

export type QueueItem = {
  id: number;
  title: string;
  category: string;
  priority: Priority;
  status: TicketStatus;
  createdAt: Date;
  slaDueAt: Date;
  slaPausedAt: Date | null;
  resolvedAt: Date | null;
  late: boolean;
  assignee: { id: number; name: string } | null;
};

export async function listQueue(query: QueueQuery, viewerId: number, now = new Date()) {
  const where = and(
    isOpen,
    filterCondition(query, viewerId, now),
    query.categoryId ? eq(tickets.categoryId, query.categoryId) : undefined,
  );
  const late = sql<boolean>`(${lateCondition(now)})`;

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: tickets.id,
        title: tickets.title,
        category: categories.name,
        priority: tickets.priority,
        status: tickets.status,
        createdAt: tickets.createdAt,
        slaDueAt: tickets.slaDueAt,
        slaPausedAt: tickets.slaPausedAt,
        resolvedAt: tickets.resolvedAt,
        late,
        assignee: { id: assignee.id, name: assignee.name },
      })
      .from(tickets)
      .innerJoin(categories, eq(categories.id, tickets.categoryId))
      .leftJoin(assignee, eq(assignee.id, tickets.assigneeId))
      .where(where)
      // Retards d'abord, puis priorité (l'enum PostgreSQL est rangé de BASSE à
      // CRITIQUE : tri décroissant = Critique en tête), puis échéance.
      .orderBy(desc(late), desc(tickets.priority), asc(tickets.slaDueAt), asc(tickets.id))
      .limit(PAGE_SIZE)
      .offset((query.page - 1) * PAGE_SIZE),
    db.select({ total: count() }).from(tickets).where(where),
  ]);

  const items: QueueItem[] = rows.map((r) => ({ ...r, assignee: r.assignee?.id ? r.assignee : null }));
  return { items, total, page: query.page, pageSize: PAGE_SIZE };
}

export type QueueSummary = {
  open: number;
  unassigned: number;
  late: number;
  mine: number;
  mineDueToday: number;
};

export async function getQueueSummary(viewerId: number, now = new Date()): Promise<QueueSummary> {
  // Fin de la journée en cours, à Paris.
  const endOfToday = sql`(date_trunc('day', ${now}::timestamptz AT TIME ZONE 'Europe/Paris') + interval '1 day') AT TIME ZONE 'Europe/Paris'`;
  const counted = (where: SQL | undefined) =>
    db.select({ n: count() }).from(tickets).where(where).then(([row]) => row.n);
  const mine = and(isOpen, eq(tickets.assigneeId, viewerId));
  const [open, unassigned, late, mineCount, mineDueToday] = await Promise.all([
    counted(isOpen),
    counted(and(isOpen, isNull(tickets.assigneeId))),
    counted(lateCondition(now)),
    counted(mine),
    counted(and(mine, isNull(tickets.slaPausedAt), lt(tickets.slaDueAt, endOfToday))),
  ]);
  return { open, unassigned, late, mine: mineCount, mineDueToday };
}

// Pastille du menu « File d'attente » : nombre de tickets en retard.
export async function countLateTickets(now = new Date()): Promise<number> {
  const [row] = await db.select({ n: count() }).from(tickets).where(lateCondition(now));
  return row.n;
}

export async function listCategories() {
  return db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.id));
}
