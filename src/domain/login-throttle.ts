// Limitation des tentatives de connexion (anti-force brute). Code pur.
//
// - Par email : 5 échecs en 15 minutes bloquent ce compte. Une connexion
//   réussie remet le compteur à zéro (l'utilisateur a retrouvé son mot de passe).
// - Par adresse IP : 20 échecs en 15 minutes bloquent cette machine, quel que
//   soit l'email essayé. Les réussites ne remettent PAS ce compteur à zéro :
//   sinon un attaquant possédant un compte valide pourrait le « nettoyer ».
//   Seuls les échecs comptent : dans une entreprise, beaucoup d'employés
//   partagent la même IP de sortie et se connectent légitimement.
//
// Le blocage se lève tout seul quand les échecs les plus anciens sortent de
// la fenêtre de 15 minutes. Les tentatives refusées pendant le blocage ne sont
// pas enregistrées, pour qu'un attaquant ne puisse pas prolonger le blocage
// du compte de quelqu'un d'autre.
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES_PER_EMAIL = 5;
export const MAX_FAILURES_PER_IP = 20;

export type LoginAttempt = { attemptedAt: Date; success: boolean };

export type ThrottleResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

const ALLOWED: ThrottleResult = { allowed: true };

// Bloque si `failures` (dates, dans la fenêtre) atteint `max`. Le délai
// d'attente court jusqu'à ce qu'on repasse sous `max` échecs dans la fenêtre.
export function throttle(failures: Date[], max: number, now: Date): ThrottleResult {
  if (failures.length < max) return ALLOWED;
  const sorted = [...failures].sort((a, b) => a.getTime() - b.getTime());
  // Pour repasser à max - 1 échecs, il faut que les (length - max + 1) plus
  // anciens sortent de la fenêtre : le dernier d'entre eux fixe la date.
  const unlockAt = sorted[sorted.length - max].getTime() + LOGIN_WINDOW_MS;
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((unlockAt - now.getTime()) / 1000)),
  };
}

function inWindow(date: Date, now: Date): boolean {
  return date.getTime() > now.getTime() - LOGIN_WINDOW_MS;
}

// Échecs d'un email pris en compte : dans la fenêtre et après la dernière réussite.
export function emailFailures(attempts: LoginAttempt[], now: Date): Date[] {
  const recent = attempts.filter((a) => inWindow(a.attemptedAt, now));
  const lastSuccess = Math.max(
    0,
    ...recent.filter((a) => a.success).map((a) => a.attemptedAt.getTime()),
  );
  return recent
    .filter((a) => !a.success && a.attemptedAt.getTime() > lastSuccess)
    .map((a) => a.attemptedAt);
}

// Échecs d'une IP pris en compte : tous ceux de la fenêtre.
export function ipFailures(attempts: LoginAttempt[], now: Date): Date[] {
  return attempts
    .filter((a) => !a.success && inWindow(a.attemptedAt, now))
    .map((a) => a.attemptedAt);
}

// Combine les deux règles ; si les deux bloquent, on garde l'attente la plus longue.
export function checkLoginThrottle(
  byEmail: LoginAttempt[],
  byIp: LoginAttempt[],
  now: Date,
): ThrottleResult {
  const results = [
    throttle(emailFailures(byEmail, now), MAX_FAILURES_PER_EMAIL, now),
    throttle(ipFailures(byIp, now), MAX_FAILURES_PER_IP, now),
  ];
  const waits = results.flatMap((r) => (r.allowed ? [] : [r.retryAfterSeconds]));
  return waits.length === 0 ? ALLOWED : { allowed: false, retryAfterSeconds: Math.max(...waits) };
}

// Les emails sont comparés sans tenir compte de la casse ni des espaces.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
