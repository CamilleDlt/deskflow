// Accès aux tickets en base. Les règles (SLA, validation, visibilité)
// viennent de src/domain ; ce fichier ne fait que lire et écrire.
import { and, asc, count, desc, eq, gte, inArray, notInArray, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import { categories, slaPolicies, ticketHistory, tickets, users } from "../db/schema";
import { computeSlaDueAt } from "../domain/sla";
import { PAGE_SIZE, type NewTicket, type TicketListQuery } from "../domain/ticket-input";
import { TICKET_STATUSES, type TicketStatus } from "../domain/ticket-status";

// ---------------------------------------------------------------------------
// Création
// ---------------------------------------------------------------------------

export type CreatedTicket = typeof tickets.$inferSelect;

// Crée le ticket et sa première ligne d'historique (aucun statut → NOUVEAU),
// dans une transaction : les deux existent, ou aucun.
// Renvoie null si la catégorie n'existe pas.
export async function createTicket(
  requesterId: number,
  input: NewTicket,
  now = new Date(),
): Promise<CreatedTicket | null> {
  return db.transaction(async (tx) => {
    const [category] = await tx.select({ id: categories.id }).from(categories).where(eq(categories.id, input.categoryId));
    if (!category) return null;

    const [policy] = await tx.select().from(slaPolicies).where(eq(slaPolicies.priority, input.priority));
    if (!policy) throw new Error(`Politique SLA manquante pour la priorité ${input.priority}`);

    const [ticket] = await tx
      .insert(tickets)
      .values({
        ...input,
        requesterId,
        createdAt: now,
        updatedAt: now,
        slaDueAt: computeSlaDueAt(now, policy.resolveMinutes),
      })
      .returning();

    await tx.insert(ticketHistory).values({
      ticketId: ticket.id,
      fromStatus: null,
      toStatus: "NOUVEAU",
      authorId: requesterId,
      createdAt: now,
    });
    return ticket;
  });
}

// ---------------------------------------------------------------------------
// Liste
// ---------------------------------------------------------------------------

// requesterId : limite aux tickets de ce demandeur ; null = tous les tickets.
export type TicketScope = { requesterId: number | null };

const assignee = alias(users, "assignee");

export type TicketListItem = {
  id: number;
  title: string;
  priority: (typeof tickets.$inferSelect)["priority"];
  status: TicketStatus;
  category: string;
  assignee: string | null;
  updatedAt: Date;
  slaDueAt: Date;
};

export type TicketList = {
  items: TicketListItem[];
  total: number; // nombre de tickets correspondant au filtre
  page: number;
  pageSize: number;
  // Nombre de tickets par statut, sans le filtre de statut (onglets).
  countsByStatus: Record<TicketStatus | "ALL", number>;
};

function scopeCondition(scope: TicketScope): SQL | undefined {
  return scope.requesterId === null ? undefined : eq(tickets.requesterId, scope.requesterId);
}

export async function listTickets(scope: TicketScope, query: TicketListQuery): Promise<TicketList> {
  const inScope = scopeCondition(scope);
  const where = and(inScope, query.status ? eq(tickets.status, query.status) : undefined);

  const [items, counts] = await Promise.all([
    db
      .select({
        id: tickets.id,
        title: tickets.title,
        priority: tickets.priority,
        status: tickets.status,
        category: categories.name,
        assignee: assignee.name,
        updatedAt: tickets.updatedAt,
        slaDueAt: tickets.slaDueAt,
      })
      .from(tickets)
      .innerJoin(categories, eq(categories.id, tickets.categoryId))
      .leftJoin(assignee, eq(assignee.id, tickets.assigneeId))
      .where(where)
      .orderBy(desc(tickets.updatedAt), desc(tickets.id))
      .limit(PAGE_SIZE)
      .offset((query.page - 1) * PAGE_SIZE),
    db.select({ status: tickets.status, n: count() }).from(tickets).where(inScope).groupBy(tickets.status),
  ]);

  const countsByStatus = Object.fromEntries([...TICKET_STATUSES, "ALL"].map((s) => [s, 0])) as TicketList["countsByStatus"];
  for (const { status, n } of counts) {
    countsByStatus[status] = n;
    countsByStatus.ALL += n;
  }

  return {
    items,
    total: query.status ? countsByStatus[query.status] : countsByStatus.ALL,
    page: query.page,
    pageSize: PAGE_SIZE,
    countsByStatus,
  };
}

// ---------------------------------------------------------------------------
// Indicateurs de l'écran « Mes tickets »
// ---------------------------------------------------------------------------

export type TicketSummary = { open: number; waiting: number; resolvedThisMonth: number };

const CLOSED_STATUSES: TicketStatus[] = ["RESOLU", "CLOTURE"];

export async function getTicketSummary(scope: TicketScope): Promise<TicketSummary> {
  const inScope = scopeCondition(scope);
  // Début du mois courant, à Paris.
  const monthStart = sql`date_trunc('month', now() AT TIME ZONE 'Europe/Paris') AT TIME ZONE 'Europe/Paris'`;
  const [open, waiting, resolved] = await Promise.all([
    db.select({ n: count() }).from(tickets).where(and(inScope, notInArray(tickets.status, CLOSED_STATUSES))),
    db.select({ n: count() }).from(tickets).where(and(inScope, eq(tickets.status, "EN_ATTENTE"))),
    db
      .select({ n: count() })
      .from(tickets)
      .where(and(inScope, inArray(tickets.status, CLOSED_STATUSES), gte(tickets.resolvedAt, monthStart))),
  ]);
  return { open: open[0].n, waiting: waiting[0].n, resolvedThisMonth: resolved[0].n };
}

// ---------------------------------------------------------------------------
// Options du formulaire de création
// ---------------------------------------------------------------------------

export async function getTicketFormOptions() {
  const [categoryRows, policies] = await Promise.all([
    db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.id)),
    db.select().from(slaPolicies),
  ]);
  return { categories: categoryRows, slaPolicies: policies };
}
