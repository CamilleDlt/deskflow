// Saisies de l'écran « Mon profil » : informations, mot de passe, jetons API.
// Fonctions pures : chaque route les appelle avant d'écrire en base.
import { checkEmail, checkName, checkPassword, text, type FieldErrors, type Validation } from "./admin-input";
import { API_TOKEN_SCOPES, type ApiTokenScope } from "./api-token-scopes";

const result = <T>(fields: FieldErrors, value: T): Validation<T> =>
  Object.keys(fields).length > 0 ? { ok: false, fields } : { ok: true, value };

export type ProfileInput = { name: string; email: string };

// Seuls le nom et l'email sont lus : un « role » glissé dans la requête est ignoré.
export function validateProfile(body: Record<string, unknown>): Validation<ProfileInput> {
  const fields: FieldErrors = {};
  const value = { name: checkName(body.name, fields), email: checkEmail(body.email, fields) };
  return result(fields, value);
}

export type PasswordChangeInput = { currentPassword: string; newPassword: string };

export function validatePasswordChange(body: Record<string, unknown>): Validation<PasswordChangeInput> {
  const fields: FieldErrors = {};
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  if (!currentPassword) fields.currentPassword = "Saisissez votre mot de passe actuel.";
  const newPassword = checkPassword(body.newPassword, fields, "newPassword");
  if (!fields.newPassword && newPassword === currentPassword) {
    fields.newPassword = "Le nouveau mot de passe doit être différent de l'actuel.";
  }
  return result(fields, { currentPassword, newPassword });
}

export const API_TOKEN_NAME_MAX = 60;
// Au-delà, les anciens jetons sont sans doute oubliés : mieux vaut les révoquer.
export const MAX_API_TOKENS = 10;

export type NewApiTokenInput = { name: string; scope: ApiTokenScope };

export function validateNewApiToken(body: Record<string, unknown>): Validation<NewApiTokenInput> {
  const fields: FieldErrors = {};
  const name = text(body.name);
  if (name.length < 2 || name.length > API_TOKEN_NAME_MAX) {
    fields.name = `Le nom doit faire entre 2 et ${API_TOKEN_NAME_MAX} caractères.`;
  }
  const scope = API_TOKEN_SCOPES.find((s) => s === body.scope);
  if (!scope) fields.scope = "Choisissez une portée.";
  return result(fields, { name, scope: scope as ApiTokenScope });
}
