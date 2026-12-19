// Détail d'un ticket et actions dessus : changement de statut, commentaire.
// Les règles viennent de src/domain/ticket-workflow.ts ; ici, on lit et
// on écrit en base, en transaction.
//
// Un ticket qu'on n'a pas le droit de voir est traité comme inexistant
// (404) : un demandeur ne peut même pas savoir qu'il existe.
import { asc, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../db";
import { categories, comments, ticketHistory, tickets, users } from "../db/schema";
import type { Priority } from "../domain/priorities";
import { hasMinRole, type Role } from "../domain/roles";
import { canSeeTicket } from "../domain/ticket-access";
import type { TicketStatus } from "../domain/ticket-status";
import {
  allowedTransitions,
  canComment,
  canSeeInternalNotes,
  checkTransition,
  statusAfterRequesterReply,
  type WorkflowUser,
} from "../domain/ticket-workflow";

export type Viewer = WorkflowUser;

export type ActionResult<T> = { ok: true; value: T } | { ok: false; status: 403 | 404 | 409; reason: string };

const NOT_FOUND = { ok: false, status: 404, reason: "Ticket introuvable." } as const;

// ---------------------------------------------------------------------------
// Lecture
// ---------------------------------------------------------------------------

export type Person = { id: number; name: string; role: Role };

export type TicketDetail = {
  id: number;
  title: string;
  description: string;
  priority: Priority;
  status: TicketStatus;
  category: string;
  requester: Person;
  assignee: Person | null;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt: Date | null;
  slaDueAt: Date;
  comments: { id: number; body: string; internal: boolean; createdAt: Date; author: Person }[];
  history: { id: number; fromStatus: TicketStatus | null; toStatus: TicketStatus; createdAt: Date; author: Person }[];
  // Ce que l'utilisateur qui consulte peut faire.
  can: { transitions: TicketStatus[]; comment: boolean; writeInternal: boolean };
};

const requester = alias(users, "requester");
const assignee = alias(users, "assignee");
const author = alias(users, "author");

export async function getTicketDetail(id: number, viewer: Viewer, now = new Date()): Promise<TicketDetail | null> {
  const [row] = await db
    .select({
      ticket: tickets,
      category: categories.name,
      requester: { id: requester.id, name: requester.name, role: requester.role },
      assignee: { id: assignee.id, name: assignee.name, role: assignee.role },
    })
    .from(tickets)
    .innerJoin(categories, eq(categories.id, tickets.categoryId))
    .innerJoin(requester, eq(requester.id, tickets.requesterId))
    .leftJoin(assignee, eq(assignee.id, tickets.assigneeId))
    .where(eq(tickets.id, id));
  if (!row || !canSeeTicket(viewer, row.ticket)) return null;

  const showInternal = canSeeInternalNotes(viewer.role);
  const [commentRows, historyRows] = await Promise.all([
    db
      .select({
        id: comments.id,
        body: comments.body,
        internal: comments.internal,
        createdAt: comments.createdAt,
        author: { id: author.id, name: author.name, role: author.role },
      })
      .from(comments)
      .innerJoin(author, eq(author.id, comments.authorId))
      .where(eq(comments.ticketId, id))
      .orderBy(asc(comments.createdAt), asc(comments.id)),
    db
      .select({
        id: ticketHistory.id,
        fromStatus: ticketHistory.fromStatus,
        toStatus: ticketHistory.toStatus,
        createdAt: ticketHistory.createdAt,
        author: { id: author.id, name: author.name, role: author.role },
      })
      .from(ticketHistory)
      .innerJoin(author, eq(author.id, ticketHistory.authorId))
      .where(eq(ticketHistory.ticketId, id))
      .orderBy(desc(ticketHistory.createdAt), desc(ticketHistory.id)),
  ]);

  const { ticket } = row;
  return {
    id: ticket.id,
    title: ticket.title,
    description: ticket.description,
    priority: ticket.priority,
    status: ticket.status,
    category: row.category,
    requester: row.requester,
    assignee: row.assignee,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    resolvedAt: ticket.resolvedAt,
    slaDueAt: ticket.slaDueAt,
    // Filtre côté serveur : une note interne ne quitte jamais la base pour un demandeur.
    comments: showInternal ? commentRows : commentRows.filter((c) => !c.internal),
    history: historyRows,
    can: {
      transitions: allowedTransitions(ticket, viewer, now),
      comment: canComment(ticket.status),
      writeInternal: showInternal,
    },
  };
}

// ---------------------------------------------------------------------------
// Écriture
// ---------------------------------------------------------------------------

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Lit le ticket en le verrouillant jusqu'à la fin de la transaction :
// deux actions simultanées sur le même ticket s'exécutent l'une après l'autre.
async function lockTicket(tx: Tx, id: number, viewer: Viewer) {
  const [ticket] = await tx.select().from(tickets).where(eq(tickets.id, id)).for("update");
  return ticket && canSeeTicket(viewer, ticket) ? ticket : null;
}

// Applique un changement de statut déjà autorisé, et l'inscrit dans l'historique.
async function setStatus(
  tx: Tx,
  ticket: typeof tickets.$inferSelect,
  to: TicketStatus,
  actor: Viewer,
  now: Date,
) {
  const changes: Partial<typeof tickets.$inferInsert> = { status: to, updatedAt: now };
  if (to === "RESOLU") changes.resolvedAt = now;
  if (ticket.status === "RESOLU" && to === "EN_COURS") changes.resolvedAt = null;
  // Prendre en charge un ticket sans technicien : on se l'attribue.
  if (to === "EN_COURS" && ticket.assigneeId === null && hasMinRole(actor.role, "AGENT")) {
    changes.assigneeId = actor.id;
  }
  const [updated] = await tx.update(tickets).set(changes).where(eq(tickets.id, ticket.id)).returning();
  await tx.insert(ticketHistory).values({
    ticketId: ticket.id,
    fromStatus: ticket.status,
    toStatus: to,
    authorId: actor.id,
    createdAt: now,
  });
  return updated;
}

export async function changeTicketStatus(
  id: number,
  to: TicketStatus,
  viewer: Viewer,
  now = new Date(),
): Promise<ActionResult<typeof tickets.$inferSelect>> {
  return db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, id, viewer);
    if (!ticket) return NOT_FOUND;
    const check = checkTransition(ticket, to, viewer, now);
    if (!check.ok) return check;
    return { ok: true, value: await setStatus(tx, ticket, to, viewer, now) };
  });
}

export async function addTicketComment(
  id: number,
  input: { body: string; internal: boolean },
  viewer: Viewer,
  now = new Date(),
): Promise<ActionResult<{ comment: typeof comments.$inferSelect; status: TicketStatus }>> {
  return db.transaction(async (tx) => {
    const ticket = await lockTicket(tx, id, viewer);
    if (!ticket) return NOT_FOUND;
    if (!canComment(ticket.status)) {
      return { ok: false, status: 409, reason: "Ce ticket est clôturé : il n'accepte plus de messages." };
    }
    if (input.internal && !canSeeInternalNotes(viewer.role)) {
      return { ok: false, status: 403, reason: "Seuls les techniciens écrivent des notes internes." };
    }

    const [comment] = await tx
      .insert(comments)
      .values({ ticketId: id, authorId: viewer.id, body: input.body, internal: input.internal, createdAt: now })
      .returning();

    // Le demandeur répond à un ticket en attente : il repart en cours.
    const next = input.internal ? null : statusAfterRequesterReply(ticket, viewer.id);
    if (next) {
      await setStatus(tx, ticket, next, viewer, now);
      return { ok: true, value: { comment, status: next } };
    }
    await tx.update(tickets).set({ updatedAt: now }).where(eq(tickets.id, id));
    return { ok: true, value: { comment, status: ticket.status } };
  });
}
