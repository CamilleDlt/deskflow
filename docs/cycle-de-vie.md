# Cycle de vie d'un ticket

Un ticket passe de « Nouveau » à « Clôturé » par des transitions contrôlées
par le serveur. **Toute transition interdite est refusée par l'API**, et
**une note interne n'apparaît jamais côté demandeur** : elle est retirée de la
réponse avant de quitter le serveur.

## Transitions

| De | Vers | Bouton | Qui |
|---|---|---|---|
| Nouveau | En cours | Prendre en charge | technicien |
| En cours | En attente | Mettre en attente | technicien |
| En attente | En cours | Reprendre | technicien ; automatique quand le demandeur répond |
| En cours | Résolu | Marquer résolu | technicien |
| Résolu | Clôturé | Clôturer | demandeur, ou administrateur |
| Résolu | En cours | Rouvrir | demandeur ou technicien, sous 7 jours après la résolution |

« Technicien » = rôle AGENT ou ADMIN. Un ticket clôturé est figé : plus de
transition ni de message.

Effets d'une transition :

- vers **En cours** sans technicien : le technicien qui agit se l'attribue
  (l'historique note « Assigné à … ») ;
- vers **En attente** : le délai SLA est mis en pause ; à la reprise,
  l'échéance est repoussée de la durée de la pause (voir
  [file-attente.md](file-attente.md)) ;
- vers **Résolu** : `resolved_at` = maintenant ; une réouverture le remet à null ;
- chaque transition ajoute une ligne à `ticket_history` (ancien statut, nouveau
  statut, auteur, date) et met à jour `updated_at`.

Règles : `src/domain/ticket-workflow.ts` (`checkTransition`, testée cas par cas).
La machine à états seule (quelles transitions existent) reste dans
`src/domain/ticket-status.ts`.

## Codes de refus

| Code | Cas |
|---|---|
| 404 | Ticket inexistant, ou invisible pour l'utilisateur (un demandeur ne peut pas savoir qu'un ticket d'un autre existe) |
| 409 | Transition qui n'existe pas (ex. Nouveau → Résolu), délai de réouverture dépassé, message sur un ticket clôturé |
| 403 | Rôle insuffisant (ex. un demandeur qui marque résolu), note interne écrite par un demandeur, requête venue d'un autre site |
| 400 | Statut inconnu, message vide ou trop long (5 000 caractères) |

Chaque action verrouille le ticket le temps de sa transaction
(`SELECT … FOR UPDATE`) : deux actions simultanées s'exécutent l'une après
l'autre, la seconde voyant le statut laissé par la première.

## Échanges et notes internes

- `POST /api/tickets/:id/comments` : `{ body, internal? }`.
- Une note interne (`internal: true`) est réservée aux techniciens et
  administrateurs, en écriture comme en lecture. L'écran la montre sur fond
  ambre avec la mention « Note interne ».
- Quand le demandeur répond à un ticket « En attente », le ticket repasse
  « En cours » (une note interne ne le relance pas).

## Écran « Détail d'un ticket » (`/tickets/:id`)

Écran 4 de la maquette. En haut, les boutons des transitions permises à
l'utilisateur (calculées par le serveur, revérifiées au clic). À gauche, la
description, les échanges et la zone de réponse. À droite :

- **Échéance SLA** : temps restant (« Reste 3 h 20 », orange au-delà de 75 % du
  délai, rouge « En retard de… » après l'échéance) et barre de progression ;
  une fois résolu, « Délai respecté » ou « Délai dépassé ».
- **Détails** : demandeur, technicien, catégorie, date de création.
- **Historique** : création, attributions et changements de statut, du plus
  récent au plus ancien.

Pour un ticket résolu, le demandeur voit jusqu'à quand il peut le rouvrir.
Les titres de la liste « Mes tickets » mènent à cet écran.

## Limites connues

- Un technicien ne peut pas céder un ticket à un collègue : l'attribution se
  fait seulement à soi-même (« M'assigner », « Prendre en charge »).

## Routes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/tickets/:id` | connecté, ticket visible | détail, échanges filtrés, historique, actions permises |
| `POST /api/tickets/:id/transition` | selon la transition | changement de statut `{ to }` |
| `POST /api/tickets/:id/comments` | connecté, ticket visible | message ; note interne réservée aux techniciens |

Tests : `src/domain/ticket-workflow.test.ts` (chaque transition par rôle,
réouverture, notes internes) et `tests/integration/ticket-lifecycle.test.ts`
(parcours complet et refus sur les vraies routes).
