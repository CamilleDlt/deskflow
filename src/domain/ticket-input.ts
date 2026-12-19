// Règles de saisie des tickets : validation d'un nouveau ticket et lecture
// des filtres de la liste. Code pur, partagé par l'API et les pages.
import { isPriority, type Priority } from "./priorities";
import { TICKET_STATUSES, type TicketStatus } from "./ticket-status";

export const TITLE_MIN = 5;
export const TITLE_MAX = 120;
export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 5000;

export type NewTicket = {
  title: string;
  description: string;
  priority: Priority;
  categoryId: number;
};

export type NewTicketField = keyof NewTicket;

export type ValidationResult =
  | { ok: true; value: NewTicket }
  | { ok: false; errors: Partial<Record<NewTicketField, string>> };

// Vérifie un nouveau ticket tel qu'il arrive du formulaire (JSON).
// L'existence de la catégorie en base est vérifiée ensuite par la route.
export function validateNewTicket(input: Record<string, unknown>): ValidationResult {
  const errors: Partial<Record<NewTicketField, string>> = {};

  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (title.length < TITLE_MIN) errors.title = `Le titre doit faire au moins ${TITLE_MIN} caractères.`;
  else if (title.length > TITLE_MAX) errors.title = `Le titre ne doit pas dépasser ${TITLE_MAX} caractères.`;

  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (description.length < DESCRIPTION_MIN) {
    errors.description = `Décrivez le problème en au moins ${DESCRIPTION_MIN} caractères.`;
  } else if (description.length > DESCRIPTION_MAX) {
    errors.description = `La description ne doit pas dépasser ${DESCRIPTION_MAX} caractères.`;
  }

  if (!isPriority(input.priority)) errors.priority = "Choisissez une priorité.";

  const categoryId = Number(input.categoryId);
  if (!Number.isInteger(categoryId) || categoryId < 1) errors.categoryId = "Choisissez une catégorie.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { title, description, priority: input.priority as Priority, categoryId } };
}

// ---------------------------------------------------------------------------
// Liste des tickets : filtre par statut et pagination (?status=EN_COURS&page=2)
// ---------------------------------------------------------------------------

export const PAGE_SIZE = 10;

export type TicketListQuery = { status: TicketStatus | null; page: number };

// Toute valeur inconnue est ignorée : la liste s'affiche sans ce filtre.
export function parseTicketListQuery(params: {
  status?: string | string[] | null;
  page?: string | string[] | null;
}): TicketListQuery {
  const status = typeof params.status === "string" ? params.status : null;
  const page = Number(typeof params.page === "string" ? params.page : 1);
  return {
    status: status && (TICKET_STATUSES as readonly string[]).includes(status) ? (status as TicketStatus) : null,
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export function pageCount(total: number, pageSize = PAGE_SIZE): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

// Identifiant d'un ticket dans l'URL : « 42 » → 42 ; tout le reste → null
// (la route répond alors 404). Plafond : le plus grand entier PostgreSQL.
export function parseTicketId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) && Number(value) <= 2_147_483_647 ? Number(value) : null;
}

// Numéro affiché d'un ticket : #1042.
export function ticketNumber(id: number): string {
  return `#${id}`;
}
