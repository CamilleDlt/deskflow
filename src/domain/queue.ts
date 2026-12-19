// File d'attente des techniciens : filtres et ordre de traitement.
//
// La file contient les tickets ouverts (Nouveau, En cours, En attente).
// Ordre : les tickets en retard d'abord, puis par priorité (Critique en
// tête), puis par échéance la plus proche.
import { PRIORITIES, type Priority } from "./priorities";
import type { TicketStatus } from "./ticket-status";

export const OPEN_STATUSES: TicketStatus[] = ["NOUVEAU", "EN_COURS", "EN_ATTENTE"];

export const QUEUE_FILTERS = ["all", "unassigned", "mine", "late"] as const;
export type QueueFilter = (typeof QUEUE_FILTERS)[number];

export const QUEUE_FILTER_LABELS: Record<QueueFilter, string> = {
  all: "Tous",
  unassigned: "Non assignés",
  mine: "Assignés à moi",
  late: "En retard",
};

export type QueueQuery = { filter: QueueFilter; categoryId: number | null; page: number };

type Param = string | string[] | null | undefined;

// Toute valeur inconnue est ignorée.
export function parseQueueQuery(params: { filter?: Param; category?: Param; page?: Param }): QueueQuery {
  const one = (value: Param) => (typeof value === "string" ? value : null);
  const filter = one(params.filter);
  const category = Number(one(params.category));
  const page = Number(one(params.page) ?? 1);
  return {
    filter: filter && (QUEUE_FILTERS as readonly string[]).includes(filter) ? (filter as QueueFilter) : "all",
    categoryId: Number.isInteger(category) && category >= 1 ? category : null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

// Rang d'urgence d'une priorité : 3 pour Critique … 0 pour Basse.
export function priorityRank(priority: Priority): number {
  return PRIORITIES.indexOf(priority);
}

type QueueItem = { priority: Priority; slaDueAt: Date; late: boolean };

// Même ordre que la requête SQL ; sert de référence aux tests.
export function compareQueueItems(a: QueueItem, b: QueueItem): number {
  if (a.late !== b.late) return a.late ? -1 : 1;
  const byPriority = priorityRank(b.priority) - priorityRank(a.priority);
  if (byPriority !== 0) return byPriority;
  return a.slaDueAt.getTime() - b.slaDueAt.getTime();
}
