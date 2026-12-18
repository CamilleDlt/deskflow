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

// Date et heure complètes (bulle d'aide) : « 4 janvier à 10:00 ».
export function formatDateTime(date: Date): string {
  return dateTime.format(date);
}
