// Dates relatives en français, comme dans la maquette : « à l'instant »,
// « il y a 12 min », « il y a 2 h », « hier », puis « 12 déc. ».
// Fuseau fixé à Paris : le serveur tourne en UTC dans Docker.
const TIME_ZONE = "Europe/Paris";

const dayKey = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const shortDate = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});
const dateTime = new Intl.DateTimeFormat("fr-FR", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

const yearOf = (date: Date) => dayKey.format(date).slice(-4);

export function formatRelativeDate(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  if (dayKey.format(date) === dayKey.format(now)) return `il y a ${Math.floor(minutes / 60)} h`;
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (dayKey.format(date) === dayKey.format(yesterday)) return "hier";
  return yearOf(date) === yearOf(now) ? shortDate.format(date) : longDate.format(date);
}

const time = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, hour: "2-digit", minute: "2-digit" });

// Moment d'un message ou d'un événement : « 08:47 » le jour même,
// « hier 09:14 », sinon « 18 déc. 09:14 » (avec l'année si elle diffère).
export function formatDayTime(date: Date, now: Date = new Date()): string {
  const hour = time.format(date);
  if (dayKey.format(date) === dayKey.format(now)) return hour;
  if (dayKey.format(date) === dayKey.format(new Date(now.getTime() - 86_400_000))) return `hier ${hour}`;
  const day = yearOf(date) === yearOf(now) ? shortDate.format(date) : longDate.format(date);
  return `${day} ${hour}`;
}

// Jour seul : « 18 déc. 2026 ».
export function formatDay(date: Date): string {
  return longDate.format(date);
}

const monthYear = new Intl.DateTimeFormat("fr-FR", { timeZone: TIME_ZONE, month: "long", year: "numeric" });

// Mois seul : « décembre 2026 » (« membre depuis… »).
export function formatMonth(date: Date): string {
  return monthYear.format(date);
}

// Date et heure complètes (bulle d'aide) : « 4 janvier à 10:00 ».
export function formatDateTime(date: Date): string {
  return dateTime.format(date);
}
