// Durée de vie d'une session.
// Une session dure 7 jours. Si l'utilisateur est actif pendant les 3 derniers
// jours, elle repart pour 7 jours : un utilisateur régulier n'est jamais
// déconnecté, un compte abandonné l'est au bout d'une semaine.
const DAY_MS = 24 * 60 * 60 * 1000;

export const SESSION_DURATION_MS = 7 * DAY_MS;
export const SESSION_RENEW_THRESHOLD_MS = 3 * DAY_MS;

export function sessionExpiresAt(now: Date): Date {
  return new Date(now.getTime() + SESSION_DURATION_MS);
}

export function isSessionExpired(expiresAt: Date, now: Date): boolean {
  return now.getTime() >= expiresAt.getTime();
}

// Vrai s'il reste moins de 3 jours : la session doit être prolongée.
export function shouldRenewSession(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() - now.getTime() < SESSION_RENEW_THRESHOLD_MS;
}
