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
      layout.tsx          applique la mise en page commune (AppShell)
      page.tsx            page d'accueil « / »
    api/health/           GET /api/health : état de l'application et de la base
  domain/                 règles métier pures
    roles.ts              EMPLOYEE, AGENT, ADMIN et hasMinRole()
    priorities.ts         BASSE, NORMALE, HAUTE, CRITIQUE
    ticket-status.ts      statuts et machine à états canTransition()
    api-token-scopes.ts   READ, READ_WRITE
  db/
    schema.ts             les 9 tables
    index.ts              connexion (pool pg + Drizzle)
    migrate.ts            applique les migrations au démarrage
    seed.ts               données initiales
  lib/
    auth/password.ts      hachage Argon2id
    initials.ts           initiales des avatars
  components/
    layout/               AppShell, Sidebar, NavLink, PageHeader, Logo, nav.ts
    ui/                   Button, Chip, Card, DataTable, Avatar
    DomainChips.tsx       pastilles priorité, statut, rôle
  instrumentation.ts      lancé au démarrage du serveur : migrations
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

Le nom du groupe ne protège rien : c'est `getCurrentUser()` (incrément 2) qui
vérifie la session sur chaque page et chaque route API.

## Rôles

Les rôles sont hiérarchiques : `EMPLOYEE` < `AGENT` < `ADMIN`.
`hasMinRole(role, minRole)` (dans `src/domain/roles.ts`) indique si un rôle
atteint le rôle minimal demandé : un ADMIN peut tout ce que peut un AGENT.

## Tests

`npm test` lance Vitest sur les fichiers `*.test.ts`. Ils couvrent les règles
pures : machine à états, hiérarchie des rôles, hachage des mots de passe,
filtrage du menu par rôle, choix du lien actif, initiales.
