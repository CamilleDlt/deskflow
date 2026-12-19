// Indicateurs du tableau de bord (écran 6), calculés à partir des tickets.
//
// Période : les 14 derniers jours. Le temps moyen de résolution et le respect
// des SLA portent sur les tickets résolus pendant la période ; la tendance
// compare aux 14 jours précédents. Les jours sont ceux de Paris.
import { isLate } from "./sla";
import type { Priority } from "./priorities";
import type { TicketStatus } from "./ticket-status";

export const PERIOD_DAYS = 14;
export const SLA_TARGET_PERCENT = 90;
const DAY_MS = 86_400_000;

export type StatTicket = {
  categoryId: number;
  priority: Priority;
  status: TicketStatus;
  assigneeId: number | null;
  createdAt: Date;
  resolvedAt: Date | null;
  slaDueAt: Date;
  slaPausedAt: Date | null;
};

export type Dashboard = {
  open: number;
  createdSinceMonday: number;
  late: number;
  lateCritical: number;
  // Minutes ; null sans ticket résolu sur la période.
  avgResolutionMinutes: number | null;
  avgResolutionDelta: number | null;
  slaPercent: number | null;
  createdPerDay: { day: string; count: number }[]; // day = AAAA-MM-JJ (Paris)
  openByCategory: { id: number; name: string; open: number }[];
  technicians: { id: number; name: string; open: number; avgResolutionMinutes: number | null; slaPercent: number | null }[];
};

// Date du jour à Paris, au format AAAA-MM-JJ.
const parisDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" });
export function parisDayKey(date: Date): string {
  return parisDay.format(date);
}

// Décale une date AAAA-MM-JJ d'un nombre de jours (calcul sur le calendrier).
function shiftDay(key: string, days: number): string {
  const date = new Date(`${key}T12:00:00Z`);
  return new Date(date.getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

// Lundi de la semaine en cours (Paris), au format AAAA-MM-JJ.
export function mondayKey(now: Date): string {
  const today = parisDayKey(now);
  const weekday = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = dimanche
  return shiftDay(today, -((weekday + 6) % 7));
}

const isOpen = (t: StatTicket) => t.status !== "RESOLU" && t.status !== "CLOTURE";

const average = (values: number[]) =>
  values.length === 0 ? null : Math.round(values.reduce((a, b) => a + b, 0) / values.length);

const percent = (part: number, total: number) => (total === 0 ? null : Math.round((part / total) * 100));

// Tickets résolus dans [from, to[ : durée de résolution et respect du délai.
function resolvedBetween(tickets: StatTicket[], from: Date, to: Date) {
  const resolved = tickets.filter((t) => t.resolvedAt && t.resolvedAt >= from && t.resolvedAt < to);
  return {
    avg: average(resolved.map((t) => (t.resolvedAt!.getTime() - t.createdAt.getTime()) / 60_000)),
    slaPercent: percent(resolved.filter((t) => t.resolvedAt! <= t.slaDueAt).length, resolved.length),
  };
}

export function computeDashboard(
  tickets: StatTicket[],
  categories: { id: number; name: string }[],
  technicians: { id: number; name: string }[],
  now: Date = new Date(),
): Dashboard {
  const periodStart = new Date(now.getTime() - PERIOD_DAYS * DAY_MS);
  const previousStart = new Date(now.getTime() - 2 * PERIOD_DAYS * DAY_MS);
  const current = resolvedBetween(tickets, periodStart, now);
  const previous = resolvedBetween(tickets, previousStart, periodStart);
  const open = tickets.filter(isOpen);
  const late = open.filter((t) => isLate(t, now));

  const today = parisDayKey(now);
  const days = Array.from({ length: PERIOD_DAYS }, (_, i) => shiftDay(today, i - (PERIOD_DAYS - 1)));
  const createdByDay = new Map(days.map((d) => [d, 0]));
  for (const t of tickets) {
    const key = parisDayKey(t.createdAt);
    if (createdByDay.has(key)) createdByDay.set(key, createdByDay.get(key)! + 1);
  }
  const monday = mondayKey(now);

  return {
    open: open.length,
    createdSinceMonday: tickets.filter((t) => parisDayKey(t.createdAt) >= monday).length,
    late: late.length,
    lateCritical: late.filter((t) => t.priority === "CRITIQUE").length,
    avgResolutionMinutes: current.avg,
    avgResolutionDelta: current.avg !== null && previous.avg !== null ? current.avg - previous.avg : null,
    slaPercent: current.slaPercent,
    createdPerDay: days.map((day) => ({ day, count: createdByDay.get(day)! })),
    openByCategory: categories
      .map((c) => ({ ...c, open: open.filter((t) => t.categoryId === c.id).length }))
      .sort((a, b) => b.open - a.open || a.name.localeCompare(b.name, "fr")),
    technicians: technicians.map((tech) => {
      const own = tickets.filter((t) => t.assigneeId === tech.id);
      const stats = resolvedBetween(own, periodStart, now);
      return {
        ...tech,
        open: own.filter(isOpen).length,
        avgResolutionMinutes: stats.avg,
        slaPercent: stats.slaPercent,
      };
    }),
  };
}
