# Architecture du code

Le code est rangé en trois couches. Chaque couche ne dépend que de celles du dessous.

1. **Règles métier pures** (`src/domain/`) : valeurs autorisées et règles
   (statuts, priorités, rôles, transitions). Aucun accès à la base ni à React :
   testables unitairement en quelques millisecondes.
2. **Accès aux données** (`src/db/`, `src/lib/`) : schéma Drizzle, migrations,
   seed, hachage des mots de passe.
3. **Routes et écrans** (`src/app/`, `src/components/`) : pages, routes API et
   composants d'interface, qui appellent les deux couches précédentes.

## Arborescence

```
src/
  app/                    routage Next.js : chaque dossier est une URL
    layout.tsx            layout racine : <html>, polices, métadonnées
    (authenticated)/      groupe des écrans connectés (absent de l'URL)
      layout.tsx          vérifie la session, applique la mise en page (AppShell)
      page.tsx            « / » : renvoie vers la file d'attente (technicien)
                          ou « Mes tickets » (demandeur)
      tickets/            « Mes tickets », « Nouveau ticket » (tickets/new),
                          détail d'un ticket (tickets/[id])
      queue/              « File d'attente » des techniciens
      dashboard/          « Tableau de bord » (ADMIN)
      admin/              « Administration » : comptes, catégories, SLA (ADMIN)
      profile/            « Mon profil » : informations, mot de passe, jetons API
      error.tsx           écran en erreur, menu conservé
    (public)/login/       écran de connexion
    api/health/           GET /api/health : état de l'application et de la base
    api/auth/             challenge, login, logout, me
    api/me/               son profil, password/, tokens/ (session obligatoire)
    api/users/            comptes : GET, POST ; [id]/ : PATCH (ADMIN)
    api/categories/       GET (connecté), POST ; [id]/ : PATCH, DELETE (ADMIN)
    api/sla-policies/     délais SLA : GET, PATCH (ADMIN)
    api/stats/            indicateurs (ADMIN) ; export/ : CSV
    api/tickets/          GET et POST /api/tickets ; [id]/ : détail,
                          transition, comments, assign
    api/queue/            GET /api/queue (AGENT et ADMIN)
    not-found.tsx         page 404 en français
    global-error.tsx      panne générale
  domain/                 règles métier pures
    roles.ts              EMPLOYEE, AGENT, ADMIN et hasMinRole()
    priorities.ts         BASSE, NORMALE, HAUTE, CRITIQUE
    ticket-status.ts      statuts et machine à états canTransition()
    api-token-scopes.ts   READ, READ_WRITE
    session-policy.ts     durée et prolongation des sessions
    login-throttle.ts     limitation des tentatives de connexion
    sla.ts                échéance SLA, pause, retard, durées lisibles
    ticket-input.ts       validation d'un ticket, filtres, pagination
    ticket-access.ts      qui voit quels tickets
    ticket-workflow.ts    qui change quel statut, attribution, notes internes,
                          réouverture
    queue.ts              filtres et ordre de la file d'attente
    admin-input.ts        saisies de l'administration, durées « 1 h 30 »
    profile-input.ts      saisies du profil et des jetons API
    stats.ts              indicateurs du tableau de bord
    csv.ts                export CSV (séparateur ;, formules neutralisées)
  db/
    schema.ts             les 9 tables
    index.ts              connexion (pool pg + Drizzle)
    migrate.ts            applique les migrations au démarrage
    seed.ts               données initiales
  lib/
    auth/                 mots de passe, jetons, sessions, cookie, captcha,
                          limitation, gardes des routes et des pages,
                          jetons API (api-tokens.ts)
    http/request.ts       IP du client, contrôle d'origine, redirection sûre
    http/responses.ts     réponses 400/404/409 avec erreurs par champ
    http/client.ts        appel JSON depuis un composant client (sendJson)
    tickets.ts            requêtes sur les tickets : création, liste
    ticket-detail.ts      détail, changement de statut, attribution,
                          commentaires
    queue.ts              requêtes de la file d'attente et compteurs
    admin.ts              comptes, catégories, délais SLA
    profile.ts            profil et mot de passe de l'utilisateur connecté
    stats.ts              lecture des tickets pour le tableau de bord, export
    format-date.ts        dates relatives en français (heure de Paris)
    initials.ts           initiales des avatars
  components/
    layout/               AppShell, Sidebar, NavLink, PageHeader, Logo, nav.ts
    auth/                 LoginForm (avec le widget ALTCHA), LogoutButton
    tickets/              NewTicketForm, StatCard, TransitionButtons,
                          CommentComposer, AssignButton
    admin/                UserDialog, SlaPoliciesForm, CategoriesPanel
    dashboard/            CreatedPerDayChart
    profile/              ProfileForm, PasswordForm, ApiTokensCard,
                          NewTokenDialog
    ui/                   Button, Chip, Card, DataTable, Avatar, FilterTabs,
                          Pagination, AutoSubmitSelect, Modal, fields
    DomainChips.tsx       pastilles priorité, statut, rôle
  instrumentation.ts      lancé au démarrage du serveur : migrations
  proxy.ts                avant chaque page : redirige vers /login sans cookie
tests/integration/        tests des routes API sur une vraie base
drizzle/                  fichiers SQL des migrations et snapshots
infra/                    Docker Compose, Caddy, scripts du VPS
```

## Groupes de routes

Un dossier entre parenthèses regroupe des pages sans apparaître dans l'URL :
`src/app/(authenticated)/tickets/page.tsx` répond à `/tickets`. Sans les
parenthèses, le nom du dossier entrerait dans l'adresse (`/authenticated/tickets`).

Next.js applique le `layout.tsx` d'un dossier à toutes ses pages. Le groupe sert
donc à choisir quelles pages reçoivent la barre latérale :

- `(authenticated)` : écrans des utilisateurs connectés, avec la barre latérale ;
- `(public)` : écrans accessibles sans connexion (la page `/login`), sans barre latérale.

Le nom du groupe ne protège rien : c'est le layout de `(authenticated)`, avec
`requirePageUser()`, qui vérifie la session en base (voir
[authentification.md](authentification.md)).

## Rôles

Les rôles sont hiérarchiques : `EMPLOYEE` < `AGENT` < `ADMIN`.
`hasMinRole(role, minRole)` (dans `src/domain/roles.ts`) indique si un rôle
atteint le rôle minimal demandé : un ADMIN peut tout ce que peut un AGENT.

## Tests

Deux niveaux, lancés tous les deux par la CI :

- `npm test` : tests unitaires (`src/**/*.test.ts`), sans base de données. Ils
  couvrent les règles pures : machine à états, rôles, mots de passe, jetons,
  sessions, limitation, captcha, cookie, menu, initiales.
- `npm run test:integration` : tests d'intégration (`tests/integration/`). Ils
  appellent les vraies routes API sur une base PostgreSQL dédiée
  (`deskflow_test`, créée et migrée automatiquement ; en CI, un service
  PostgreSQL de GitHub Actions).
