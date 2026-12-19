# Base de données

PostgreSQL 17, décrite en TypeScript dans `src/db/schema.ts` avec Drizzle ORM.
Les noms de tables sont au pluriel (`users` et non `user`, mot réservé en
PostgreSQL). Toutes les dates sont en `timestamptz` (avec fuseau horaire).

## Tables

| Table | Rôle | Colonnes principales |
|---|---|---|
| `users` | Comptes | `name`, `email` (unique), `password_hash` (Argon2id), `role`, `active` |
| `sessions` | Sessions de connexion | `id`, `user_id`, `secret_hash` (SHA-256), `expires_at` |
| `login_attempts` | Anti-force brute | `email`, `attempted_at`, `success` |
| `api_tokens` | Jetons d'accès API | `user_id`, `name`, `scope`, `secret_hash`, `last_used_at` |
| `categories` | Catégories de tickets | `name` (unique), `description` |
| `sla_policies` | Délais par priorité | `priority` (clé), `take_minutes`, `resolve_minutes` |
| `tickets` | Tickets | `title`, `description`, `priority`, `status`, `category_id`, `requester_id`, `assignee_id`, `sla_due_at`, `sla_paused_at` (début de la pause, null hors « En attente »), `resolved_at` |
| `comments` | Commentaires et notes internes | `ticket_id`, `author_id`, `body`, `internal` |
| `ticket_history` | Changements de statut et attributions | `ticket_id`, `from_status` (null à la création), `to_status`, `assigned_to_id` (rempli pour « Assigné à … », statut inchangé), `author_id` |

Suppression d'une ligne référencée :
- supprimer un utilisateur supprime ses sessions et jetons (`cascade`) ;
- supprimer un ticket supprime ses commentaires et son historique (`cascade`) ;
- une catégorie ou un demandeur encore utilisé par un ticket ne peut pas être
  supprimé (`restrict`) : on désactive un compte au lieu de le supprimer ;
- supprimer un technicien désassigne ses tickets (`set null`).

## Types énumérés

Les valeurs viennent de `src/domain/` et sont appliquées par PostgreSQL, qui
refuse toute autre valeur.

| Type | Valeurs |
|---|---|
| `role` | `EMPLOYEE`, `AGENT`, `ADMIN` |
| `priority` | `BASSE`, `NORMALE`, `HAUTE`, `CRITIQUE` |
| `ticket_status` | `NOUVEAU`, `EN_COURS`, `EN_ATTENTE`, `RESOLU`, `CLOTURE` |
| `api_token_scope` | `READ`, `READ_WRITE` |

## Migrations

- Créer une migration : modifier `schema.ts`, puis
  `npx drizzle-kit generate --name <nom>`. Le SQL est écrit dans `drizzle/`.
- Les migrations sont appliquées automatiquement au démarrage du serveur
  (`src/instrumentation.ts` appelle `runMigrations()`), en local comme en production.
- En local, on peut aussi les appliquer sans lancer le serveur :
  `npx drizzle-kit migrate`.

### Règles

1. **Ne jamais modifier une migration déjà jouée en production.** Le migrateur
   ne compare que des horodatages : un fichier déjà appliqué n'est jamais
   relu, la modification serait ignorée sans erreur. On corrige par une
   nouvelle migration.
2. **Une retouche manuelle du SQL peut changer le chemin, pas la destination.**
   `drizzle-kit generate` calcule la migration suivante en comparant
   `schema.ts` au dernier snapshot (`drizzle/meta/*_snapshot.json`), jamais
   au SQL. Le SQL retouché doit donc aboutir exactement au schéma décrit.
3. Après une retouche, `npx drizzle-kit generate` doit répondre
   « No schema changes » et `npx drizzle-kit check` « Everything's fine ».

### Historique

| Migration | Contenu |
|---|---|
| `0000_init` | Table `tickets` minimale du squelette |
| `0001_fondations` | Les 9 tables et 4 types énumérés. Retouchée à la main : `tickets` est supprimée puis recréée (au lieu de 12 `ALTER TABLE`), car l'ajout de colonnes `NOT NULL` échouerait sur une table non vide. Les données de test du squelette sont abandonnées. |
| `0002_login_attempts_ip` | Colonne `ip` (nullable) et index `(ip, attempted_at)` sur `login_attempts`, pour la limitation par IP. |
| `0003_sla_pause_assignment` | `tickets.sla_paused_at` (pause du délai SLA) et `ticket_history.assigned_to_id` (événements d'attribution). Deux colonnes nullables : rien à remplir sur les données existantes. |
