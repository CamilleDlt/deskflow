# Interface

Les écrans suivent la maquette validée (`Maquette DeskFlow.pdf`).

## Thème

- **Tailwind CSS 4**, branché sur Turbopack par la règle `turbopack.rules`
  de `next.config.ts`. Sans cette règle, les classes Tailwind sont ignorées.
- Thème déclaré dans `src/app/globals.css` (`@theme`) : fond de page
  `bg-page` (#f5f6fa), police de texte Inter (`font-sans`), police de titre
  Plus Jakarta Sans (`font-display`).
- Couleur d'accent : dégradé indigo-600 → violet-600 (palettes Tailwind).

## Mise en page

`AppShell` (`src/components/layout/`) entoure tous les écrans du groupe `(authenticated)` :

- **ordinateur** (largeur ≥ 1024 px) : barre latérale fixe à gauche, avec la
  navigation en deux sections (Support, Pilotage), l'encart « Assistant IA »
  et l'utilisateur connecté (lien vers « Mon profil »), avec le bouton de
  déconnexion ;
- **téléphone** : barre du haut avec un menu dépliant (`<details>`), qui se
  referme après un clic sur un lien.

Les liens du menu sont décrits dans `nav.ts`, chacun avec son rôle minimal :

| Lien | Adresse | Rôle minimal |
|---|---|---|
| Mes tickets | `/tickets` | EMPLOYEE |
| Nouveau ticket | `/tickets/new` | EMPLOYEE |
| File d'attente | `/queue` | AGENT |
| Tableau de bord | `/dashboard` | ADMIN |
| Administration | `/admin` | ADMIN |

`navForRole(role)` filtre le menu selon le rôle de l'utilisateur connecté. Masquer un lien est un confort : le serveur vérifie
toujours les droits. Le lien actif est celui dont l'adresse est le plus long
préfixe de la page courante (`activeHref`).

`PageHeader` affiche le titre, le sous-titre et les actions de chaque écran.

## Composants de base (`src/components/ui/`)

| Composant | Usage |
|---|---|
| `Button`, `ButtonLink` | Variantes `primary`, `secondary`, `danger`, `ghost` ; tailles `sm`, `md`. `ButtonLink` est un lien Next.js stylé en bouton. |
| `Chip` | Pastille colorée, avec ou sans point (`dot`). |
| `Card`, `CardHeader`, `CardBody` | Bloc blanc arrondi, avec titre et action optionnels. |
| `DataTable` | Tableau générique : colonnes décrites une fois, message si vide, classe par ligne (ex. retard), défilement horizontal sur téléphone. |
| `Field`, `TextInput`, `PasswordInput` (`fields.tsx`) | Champs de formulaire : libellé, aide, erreur sous le champ, œil pour les mots de passe. |
| `Avatar` | Initiales dans une pastille ronde (`soft` ou `solid`). |
| `FilterTabs`, `Pagination` | Onglets de filtre et pied de liste ; l'état vit dans l'URL. |
| `Modal` | Fenêtre modale native (`<dialog>`) : focus piégé, fermeture par Échap. |

Pastilles métier (`src/components/DomainChips.tsx`) :

| Composant | Couleurs |
|---|---|
| `PriorityChip` | Basse gris, Normale bleu, Haute orange, Critique rouge |
| `StatusChip` | Nouveau violet, En cours bleu, En attente ambre, Résolu vert, Clôturé gris |
| `RoleChip` | Demandeur gris, Technicien indigo, Admin violet |

## Erreurs et états vides

| Cas | Ce que voit l'utilisateur | Fichier |
|---|---|---|
| Adresse inconnue, ticket interdit | « Page introuvable » | `src/app/not-found.tsx` |
| Un écran plante | Message dans la page, menu conservé, bouton « Réessayer », référence à chercher dans les journaux du serveur | `src/app/(authenticated)/error.tsx` |
| Panne générale (base injoignable) | Page « momentanément indisponible » | `src/app/global-error.tsx` |
| Erreur dans un formulaire | Message sous le champ concerné | `sendJson` + `Field` |
| Liste vide | Phrase qui explique pourquoi | `emptyMessage` de `DataTable` |

Le détail d'une erreur n'est jamais affiché, seulement journalisé.

## Accessibilité

Tous les écrans ont été audités avec axe-core (WCAG 2.1 A et AA) : aucune violation.

- Textes secondaires (`slate-500`) assombris dans le thème pour un contraste
  d'au moins 4,5:1. Ne pas utiliser `slate-400` pour du texte à lire.
- Première touche Tab : lien « Aller au contenu », qui saute le menu.
- Fenêtres modales natives, erreurs et confirmations annoncées aux lecteurs
  d'écran (`role="alert"`, `role="status"`).
- Une couleur est toujours doublée d'un texte (priorité, statut, retard).

## Écran de connexion (`/login`)

Écran 1 de la maquette, dans le groupe `(public)` : présentation de DeskFlow
centrée à gauche (masquée sur téléphone), formulaire à droite.

- Le widget ALTCHA (« Je ne suis pas un robot », en français) est résolu au
  moment de l'envoi ; l'utilisateur n'a rien à cocher.
- Un bouton œil affiche ou masque le mot de passe (l'œil natif d'Edge est
  masqué pour éviter le doublon).
- Absents par rapport à la maquette : « Mot de passe oublié ? » (aucun email
  n'est envoyé), « Rester connecté » (la session dure toujours 7 jours), la
  liste des comptes de démonstration et la mention « Projet démo ».
- Le formulaire désactive la validation HTML du navigateur (`noValidate`) : le
  widget marque sa case comme invalide tant qu'elle n'est pas cochée, ce qui
  bloquerait l'envoi. Le serveur vérifie les champs.
- Après connexion, l'utilisateur revient sur la page demandée (`?next=`,
  limité aux chemins internes).
