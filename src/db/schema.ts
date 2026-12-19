// Schéma de la base DeskFlow (9 tables).
// Les valeurs autorisées (rôles, priorités, statuts, portées) viennent de
// src/domain/ : le code métier reste la source de vérité, la base les applique.
import {
  boolean,
  index,
  integer,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { API_TOKEN_SCOPES } from "../domain/api-token-scopes";
import { PRIORITIES } from "../domain/priorities";
import { ROLES } from "../domain/roles";
import { TICKET_STATUSES } from "../domain/ticket-status";

// Toutes les dates sont stockées avec fuseau horaire (timestamptz) :
// indispensable pour comparer correctement une échéance SLA à « maintenant ».
const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

// ---------------------------------------------------------------------------
// Types énumérés PostgreSQL
// ---------------------------------------------------------------------------
export const roleEnum = pgEnum("role", ROLES);
export const priorityEnum = pgEnum("priority", PRIORITIES);
export const ticketStatusEnum = pgEnum("ticket_status", TICKET_STATUSES);
export const apiTokenScopeEnum = pgEnum("api_token_scope", API_TOKEN_SCOPES);

// ---------------------------------------------------------------------------
// Authentification
// ---------------------------------------------------------------------------
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  // Hash Argon2id, jamais le mot de passe en clair.
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull().default("EMPLOYEE"),
  // Un compte désactivé ne peut plus se connecter (incrément 6).
  active: boolean("active").notNull().default(true),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

// Une ligne par session ouverte. Le cookie porte « <id>.<secret> » ;
// la base ne garde que le SHA-256 du secret (hex).
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    secretHash: text("secret_hash").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId)],
);

// Journal des tentatives de connexion, pour limiter la force brute :
// 5 échecs par email et 20 échecs par adresse IP en 15 minutes.
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull(),
    // Adresse IP du client (transmise par Caddy) ; null si inconnue.
    ip: text("ip"),
    attemptedAt: timestamptz("attempted_at").notNull().defaultNow(),
    success: boolean("success").notNull(),
  },
  (t) => [
    index("login_attempts_email_idx").on(t.email, t.attemptedAt),
    index("login_attempts_ip_idx").on(t.ip, t.attemptedAt),
  ],
);

// Jetons d'accès API (Authorization: Bearer), même principe de hash que les sessions.
export const apiTokens = pgTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    scope: apiTokenScopeEnum("scope").notNull().default("READ"),
    secretHash: text("secret_hash").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    lastUsedAt: timestamptz("last_used_at"),
  },
  (t) => [index("api_tokens_user_id_idx").on(t.userId)],
);

// ---------------------------------------------------------------------------
// Référentiels (gérés par l'admin)
// ---------------------------------------------------------------------------
export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  description: text("description"),
});

// Délais SLA par priorité, en minutes : prise en charge et résolution.
export const slaPolicies = pgTable("sla_policies", {
  priority: priorityEnum("priority").primaryKey(),
  takeMinutes: integer("take_minutes").notNull(),
  resolveMinutes: integer("resolve_minutes").notNull(),
});

// ---------------------------------------------------------------------------
// Tickets
// ---------------------------------------------------------------------------
export const tickets = pgTable(
  "tickets",
  {
    id: serial("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    priority: priorityEnum("priority").notNull(),
    status: ticketStatusEnum("status").notNull().default("NOUVEAU"),
    // « restrict » : on ne peut pas supprimer une catégorie encore utilisée.
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    requesterId: integer("requester_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    // Null tant qu'aucun technicien ne s'est assigné le ticket.
    assigneeId: integer("assignee_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    updatedAt: timestamptz("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    resolvedAt: timestamptz("resolved_at"),
    // Échéance de résolution, calculée à la création depuis sla_policies.
    // Repoussée de la durée de chaque pause (voir slaPausedAt).
    slaDueAt: timestamptz("sla_due_at").notNull(),
    // Début de la pause du délai SLA : rempli tant que le ticket est
    // « En attente » (on attend le demandeur), null sinon.
    slaPausedAt: timestamptz("sla_paused_at"),
  },
  (t) => [
    index("tickets_requester_id_idx").on(t.requesterId),
    index("tickets_assignee_id_idx").on(t.assigneeId),
    index("tickets_status_idx").on(t.status),
  ],
);

// Commentaires publics et notes internes (internal = true, réservées
// aux AGENT et ADMIN, jamais renvoyées au demandeur).
export const comments = pgTable(
  "comments",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    body: text("body").notNull(),
    internal: boolean("internal").notNull().default(false),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [index("comments_ticket_id_idx").on(t.ticketId)],
);

// Historique des changements de statut. fromStatus est null à la création.
export const ticketHistory = pgTable(
  "ticket_history",
  {
    id: serial("id").primaryKey(),
    ticketId: integer("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    fromStatus: ticketStatusEnum("from_status"),
    toStatus: ticketStatusEnum("to_status").notNull(),
    // Rempli pour un événement d'attribution (« Assigné à … ») :
    // le statut ne change pas, from_status = to_status.
    assignedToId: integer("assigned_to_id").references(() => users.id, { onDelete: "restrict" }),
    authorId: integer("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
  },
  (t) => [index("ticket_history_ticket_id_idx").on(t.ticketId)],
);

// Types TypeScript déduits du schéma, réutilisables partout.
export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type SlaPolicy = typeof slaPolicies.$inferSelect;
export type Ticket = typeof tickets.$inferSelect;
export type Comment = typeof comments.$inferSelect;
export type TicketHistoryEntry = typeof ticketHistory.$inferSelect;
