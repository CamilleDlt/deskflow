# Tickets : création et suivi

Un utilisateur connecté déclare un incident (écran « Nouveau ticket ») et suit
ses demandes (écran « Mes tickets »). **Un demandeur ne voit jamais les tickets
des autres** : la règle est appliquée par le serveur, dans l'API comme dans les pages.

## Création (`POST /api/tickets`)

Corps JSON : `{ title, description, priority, categoryId }`.

| Champ | Règle |
|---|---|
| `title` | 5 à 120 caractères, espaces de début et de fin retirés |
| `description` | 10 à 5 000 caractères |
| `priority` | `BASSE`, `NORMALE`, `HAUTE` ou `CRITIQUE` |
| `categoryId` | une catégorie existante |

En cas d'erreur, la réponse est 400 avec un message par champ :
`{ error, fields: { title: "…" } }`. Le formulaire les affiche sous chaque champ.

Le serveur fixe lui-même le reste, quoi que contienne le corps : demandeur =
utilisateur connecté, statut `NOUVEAU`, aucun technicien. Dans une même
transaction, il enregistre aussi la première ligne de `ticket_history`
(aucun statut → `NOUVEAU`).

## Échéance SLA

`sla_due_at` = date de création + délai de résolution de la priorité
(table `sla_policies`), calculé par `computeSlaDueAt` (`src/domain/sla.ts`).

| Priorité | Prise en charge | Résolution |
|---|---|---|
| Critique | 15 min | 4 h |
| Haute | 1 h | 8 h |
| Normale | 4 h | 2 j |
| Basse | 8 h | 5 j |

Les délais sont en **heures pleines** (24 h sur 24, week-end compris), comme
proposé dans le plan pour le MVP. Le formulaire affiche les délais de la
priorité choisie.

## Liste (`GET /api/tickets` et écran « Mes tickets »)

| Paramètre | Effet |
|---|---|
| `status` | filtre par statut ; valeur inconnue ignorée |
| `page` | page de 10 tickets, du plus récemment modifié au plus ancien |

Visibilité (`src/domain/ticket-access.ts`) : un demandeur ne reçoit que ses
tickets ; un technicien ou un administrateur reçoit tous les tickets.
L'écran « Mes tickets » montre toujours les tickets créés par l'utilisateur,
quel que soit son rôle (la file d'attente des techniciens est l'incrément 5).

L'écran affiche aussi :

- trois indicateurs : tickets ouverts (ni résolus ni clôturés), en attente de
  votre réponse (`EN_ATTENTE`), résolus ce mois-ci (mois de Paris) ;
- un onglet par statut avec son nombre de tickets ;
- la date de mise à jour en relatif (« il y a 12 min », « hier », « 12 déc. »),
  en heure de Paris (`src/lib/format-date.ts`).

## Écarts à la maquette

- Pas de recherche ni de cloche de notifications (hors périmètre du MVP).
- Pas de pièce jointe : fonction bonus.
- Une ligne de la liste ne s'ouvre pas encore : le détail d'un ticket arrive à
  l'incrément 4.

## Fichiers

| Fichier | Rôle |
|---|---|
| `src/domain/sla.ts` | échéance et durées lisibles |
| `src/domain/ticket-input.ts` | validation, filtres, pagination |
| `src/domain/ticket-access.ts` | qui voit quels tickets |
| `src/lib/tickets.ts` | requêtes : création, liste, indicateurs, options du formulaire |
| `src/app/api/tickets/route.ts` | API |
| `src/app/(authenticated)/tickets/` | écrans « Mes tickets » et « Nouveau ticket » |
| `tests/integration/tickets.test.ts` | cloisonnement, SLA, validation, filtres, pagination |
