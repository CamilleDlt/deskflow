// Délais de service (SLA). Chaque priorité a deux délais, en minutes
// (table sla_policies) : prise en charge et résolution.
//
// MVP : délais en heures pleines (24 h sur 24, week-end compris), comme
// proposé dans le plan. Les heures ouvrées viendront plus tard.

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
