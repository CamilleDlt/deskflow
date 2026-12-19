// Réponses communes des routes d'administration.
import type { FieldErrors } from "@/domain/admin-input";

// 400 avec les erreurs par champ, affichées sous chaque champ du formulaire.
export function invalid(fields: FieldErrors, error = "Le formulaire contient des erreurs."): Response {
  return Response.json({ error, fields }, { status: 400 });
}

// Refus métier (404, 409), avec le champ concerné quand il y en a un.
export function refused(result: { status: number; reason: string; field?: string }): Response {
  const fields = result.field ? { [result.field]: result.reason } : undefined;
  return Response.json({ error: result.reason, fields }, { status: result.status });
}

// Identifiant numérique d'une URL (/api/users/12) ; null si invalide.
export function parseId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}
