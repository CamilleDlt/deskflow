// Saisies de l'écran « Administration » : comptes, catégories, délais SLA.
// Fonctions pures : chaque route les appelle avant d'écrire en base.
import { PRIORITIES, type Priority } from "./priorities";
import { ROLES, type Role } from "./roles";

export type FieldErrors = Record<string, string>;
export type Validation<T> = { ok: true; value: T } | { ok: false; fields: FieldErrors };

export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;
export const CATEGORY_MAX = 40;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isRole = (value: unknown): value is Role => (ROLES as readonly unknown[]).includes(value);
export const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function checkName(value: unknown, fields: FieldErrors): string {
  const name = text(value);
  if (name.length < NAME_MIN || name.length > NAME_MAX) {
    fields.name = `Le nom doit faire entre ${NAME_MIN} et ${NAME_MAX} caractères.`;
  }
  return name;
}

// Emails comparés en minuscules : « Lea@… » et « lea@… » sont le même compte.
export function checkEmail(value: unknown, fields: FieldErrors): string {
  const email = text(value).toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) fields.email = "Adresse email invalide.";
  return email;
}

export function checkPassword(value: unknown, fields: FieldErrors, key = "password"): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    fields[key] =
      password.length > PASSWORD_MAX
        ? `Le mot de passe doit faire au plus ${PASSWORD_MAX} caractères.`
        : `Le mot de passe doit faire au moins ${PASSWORD_MIN} caractères.`;
  }
  return password;
}

export type NewUserInput = { name: string; email: string; role: Role; password: string };

export function validateNewUser(body: unknown): Validation<NewUserInput> {
  const input = (body ?? {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  const name = checkName(input.name, fields);
  const email = checkEmail(input.email, fields);
  const password = checkPassword(input.password, fields);
  if (!isRole(input.role)) fields.role = "Choisissez un rôle.";
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value: { name, email, role: input.role as Role, password } };
}

// Modification : seuls les champs envoyés changent.
export type UserUpdate = Partial<{ name: string; email: string; role: Role; active: boolean; password: string }>;

export function validateUserUpdate(body: unknown): Validation<UserUpdate> {
  const input = (body ?? {}) as Record<string, unknown>;
  const fields: FieldErrors = {};
  const value: UserUpdate = {};
  if (input.name !== undefined) value.name = checkName(input.name, fields);
  if (input.email !== undefined) value.email = checkEmail(input.email, fields);
  if (input.password !== undefined && input.password !== "") value.password = checkPassword(input.password, fields);
  if (input.role !== undefined) {
    if (isRole(input.role)) value.role = input.role;
    else fields.role = "Choisissez un rôle.";
  }
  if (input.active !== undefined) {
    if (typeof input.active === "boolean") value.active = input.active;
    else fields.active = "Valeur invalide.";
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}

// Un administrateur ne peut ni se désactiver ni se retirer le rôle Admin :
// il y a ainsi toujours au moins un administrateur actif.
export function checkSelfUpdate(actorId: number, targetId: number, update: UserUpdate): string | null {
  if (actorId !== targetId) return null;
  if (update.active === false) return "Vous ne pouvez pas désactiver votre propre compte.";
  if (update.role !== undefined && update.role !== "ADMIN") {
    return "Vous ne pouvez pas retirer votre propre rôle d'administrateur.";
  }
  return null;
}

export function validateCategoryName(body: unknown): Validation<{ name: string }> {
  const name = text((body as Record<string, unknown> | null)?.name);
  if (name.length < 2 || name.length > CATEGORY_MAX) {
    return { ok: false, fields: { name: `Le nom doit faire entre 2 et ${CATEGORY_MAX} caractères.` } };
  }
  return { ok: true, value: { name } };
}

// ---------------------------------------------------------------------------
// Délais SLA : saisis comme ils s'affichent (« 15 min », « 1 h 30 », « 2 j »)
// ---------------------------------------------------------------------------

const DURATION_PATTERNS: [RegExp, (m: RegExpMatchArray) => number][] = [
  [/^(\d+)\s*(?:j|jours?)$/, (m) => Number(m[1]) * 1440],
  [/^(\d+)\s*(?:h|heures?)(?:\s*(\d{1,2})(?:\s*min)?)?$/, (m) => Number(m[1]) * 60 + Number(m[2] ?? 0)],
  [/^(\d+)\s*(?:min|minutes?)?$/, (m) => Number(m[1])],
];

// Nombre de minutes, ou null si la saisie n'est pas comprise.
export function parseDuration(input: string): number | null {
  const value = input.trim().toLowerCase().replace(",", ".");
  for (const [pattern, toMinutes] of DURATION_PATTERNS) {
    const match = value.match(pattern);
    if (match) {
      const minutes = toMinutes(match);
      return minutes > 0 ? minutes : null;
    }
  }
  return null;
}

export const SLA_MAX_MINUTES = 30 * 1440;

export type SlaPolicyInput = { priority: Priority; takeMinutes: number; resolveMinutes: number };

// Attend les quatre priorités, en minutes. Erreurs par champ : « HAUTE.take ».
export function validateSlaPolicies(body: unknown): Validation<SlaPolicyInput[]> {
  const list = (body as { policies?: unknown } | null)?.policies;
  const byPriority = new Map(
    (Array.isArray(list) ? list : []).map((p) => [(p as Record<string, unknown>)?.priority, p as Record<string, unknown>]),
  );
  const fields: FieldErrors = {};
  const value: SlaPolicyInput[] = [];
  const valid = (n: unknown): n is number => Number.isInteger(n) && (n as number) > 0 && (n as number) <= SLA_MAX_MINUTES;

  for (const priority of PRIORITIES) {
    const policy = byPriority.get(priority);
    const take = policy?.takeMinutes;
    const resolve = policy?.resolveMinutes;
    if (!valid(take)) fields[`${priority}.take`] = "Durée invalide (de 1 min à 30 j).";
    if (!valid(resolve)) fields[`${priority}.resolve`] = "Durée invalide (de 1 min à 30 j).";
    else if (valid(take) && take > resolve) {
      fields[`${priority}.take`] = "La prise en charge doit être plus courte que la résolution.";
    }
    if (valid(take) && valid(resolve)) value.push({ priority, takeMinutes: take, resolveMinutes: resolve });
  }
  if (Object.keys(fields).length > 0) return { ok: false, fields };
  return { ok: true, value };
}
