// Délais de service (SLA). Chaque priorité a deux délais, en minutes
// (table sla_policies) : prise en charge et résolution.
//
// MVP : délais en heures pleines (24 h sur 24, week-end compris), comme
// proposé dans le plan. Les heures ouvrées viendront plus tard.
//
// Pause : tant qu'un ticket est « En attente » (on attend le demandeur), le
// délai est suspendu. À la reprise, l'échéance est repoussée de la durée de
// la pause (slaDueAfterPause).
import type { TicketStatus } from "./ticket-status";

const MINUTE_MS = 60_000;

// Échéance de résolution d'un ticket : création + délai de résolution.
export function computeSlaDueAt(createdAt: Date, resolveMinutes: number): Date {
  return new Date(createdAt.getTime() + resolveMinutes * MINUTE_MS);
}

// Durée lisible : 15 min, 1 h, 1 h 30, 2 j, 30 h.
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const days = minutes / 1440;
  if (Number.isInteger(days) && days >= 2) return `${days} j`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Suivi de l'échéance (carte « Échéance SLA » du détail d'un ticket)
// ---------------------------------------------------------------------------

export type SlaState =
  // Ticket ouvert : part du délai consommée (0 à 1) et minutes restantes (négatif = retard).
  | { kind: "running"; ratio: number; remainingMinutes: number }
  // Ticket en attente : délai suspendu, temps restant figé au début de la pause.
  | { kind: "paused"; ratio: number; remainingMinutes: number }
  // Ticket résolu : délai tenu ou non.
  | { kind: "done"; met: boolean };

export function slaState(
  ticket: { createdAt: Date; slaDueAt: Date; resolvedAt: Date | null; slaPausedAt?: Date | null },
  now: Date = new Date(),
): SlaState {
  if (ticket.resolvedAt) return { kind: "done", met: ticket.resolvedAt <= ticket.slaDueAt };
  // En pause, le temps est arrêté au début de la pause.
  const at = ticket.slaPausedAt ?? now;
  const total = ticket.slaDueAt.getTime() - ticket.createdAt.getTime();
  const elapsed = at.getTime() - ticket.createdAt.getTime();
  return {
    kind: ticket.slaPausedAt ? "paused" : "running",
    ratio: total > 0 ? Math.min(1, Math.max(0, elapsed / total)) : 1,
    remainingMinutes: Math.floor((ticket.slaDueAt.getTime() - at.getTime()) / 60_000),
  };
}

// Échéance à la reprise : repoussée de la durée de la pause.
export function slaDueAfterPause(slaDueAt: Date, pausedAt: Date, now: Date): Date {
  return new Date(slaDueAt.getTime() + Math.max(0, now.getTime() - pausedAt.getTime()));
}

// En retard = encore ouvert, délai non suspendu, échéance passée.
export function isLate(
  ticket: { status: TicketStatus; slaDueAt: Date; slaPausedAt: Date | null },
  now: Date = new Date(),
): boolean {
  const open = ticket.status !== "RESOLU" && ticket.status !== "CLOTURE";
  return open && ticket.slaPausedAt === null && ticket.slaDueAt < now;
}

// « Reste 3 h 20 », « Reste 12 min », « En retard de 1 h 05 ».
export function formatRemaining(remainingMinutes: number): string {
  if (remainingMinutes < 0) return `En retard de ${approximate(-remainingMinutes)}`;
  return `Reste ${approximate(remainingMinutes)}`;
}

// Au-delà de 2 jours, la précision à la minute n'aide pas : « 4 j ».
function approximate(minutes: number): string {
  const days = Math.floor(minutes / (24 * 60));
  return days >= 2 ? `${days} j` : formatDuration(minutes);
}
