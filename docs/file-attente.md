# File d'attente des techniciens

Écran 5 de la maquette (`/queue`), réservé aux techniciens et administrateurs.
Critère de l'incrément : **un technicien s'assigne un ticket et le fait passer
en cours ; les retards remontent en tête de file.**

## Ce que montre l'écran

- **Trois compteurs :**
  - **À traiter** : tickets ouverts (Nouveau, En cours, En attente), dont
    combien sans technicien ;
  - **En retard** : échéance SLA dépassée ;
  - **Assignés à moi** : tickets ouverts du technicien connecté, dont combien
    arrivent à échéance avant ce soir minuit (heure de Paris).
- **Filtres :** Tous, Non assignés, Assignés à moi, En retard, et une liste
  déroulante Catégorie. Ils se combinent (« Assignés à moi » + « Réseau ») et
  vivent dans l'URL : `/queue?filter=mine&category=4&page=2`.
- **La liste**, 10 tickets par page. Chaque ligne affiche le temps restant
  (« Reste 3 h 20 », orange au-delà de 75 % du délai, « Reste 4 j » au-delà de
  deux jours), le retard en rouge, ou « En pause ». Sans technicien, la ligne
  propose **M'assigner**.
- **Pastille rouge** sur « File d'attente » dans le menu : nombre de tickets
  en retard, sur tous les écrans.

Un technicien ou un administrateur arrive directement sur cet écran après la
connexion ; un demandeur arrive sur « Mes tickets ».

## Ordre de la file

1. Les tickets **en retard** d'abord ;
2. puis par **priorité** : Critique, Haute, Normale, Basse ;
3. puis par **échéance** la plus proche.

Un ticket est en retard s'il est ouvert, que son délai n'est pas en pause et
que son échéance est passée (`isLate` dans `src/domain/sla.ts`, même condition
dans la requête SQL). L'ordre de référence est `compareQueueItems` dans
`src/domain/queue.ts`, testé cas par cas ; la requête SQL l'applique.

## Attribution

- **M'assigner** (`POST /api/tickets/:id/assign`) : le technicien connecté
  devient le technicien du ticket. Le statut ne change pas : le ticket reste
  « Nouveau » jusqu'à « Prendre en charge ». Le bouton est aussi sur l'écran
  de détail.
- **Prendre en charge** un ticket sans technicien l'attribue aussi à celui qui
  clique (incrément 4).
- Refus : 403 pour un demandeur, 409 si le ticket est résolu ou clôturé, s'il
  vous est déjà assigné ou si un autre technicien l'a déjà. Le ticket est
  verrouillé pendant l'opération : deux techniciens qui cliquent en même temps
  ne peuvent pas se l'attribuer tous les deux.
- Chaque attribution ajoute à l'historique une ligne « Assigné à … »
  (`ticket_history.assigned_to_id`, statut inchangé).

## Pause du délai SLA

Quand un ticket passe « En attente », on attend le demandeur : le délai est
suspendu, comme l'indique la maquette (« En pause »).

- Passage en attente : `tickets.sla_paused_at` = maintenant.
- Reprise (bouton « Reprendre » ou réponse du demandeur) : l'échéance est
  repoussée de la durée de la pause, et `sla_paused_at` revient à null.
- Pendant la pause, le ticket n'est jamais compté en retard. La carte SLA du
  détail affiche « En pause » et le temps qui restera à la reprise.

Exemple : un ticket Haute (8 h) créé à 9 h, en attente de 10 h à 14 h, a son
échéance repoussée de 17 h à 21 h.

## Routes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/queue` | AGENT, ADMIN | file paginée et compteurs ; paramètres `filter`, `category`, `page` |
| `POST /api/tickets/:id/assign` | AGENT, ADMIN | « M'assigner » |

## Tests

- `src/domain/queue.test.ts` : lecture des filtres, ordre de la file.
- `src/domain/sla.test.ts` : pause, report de l'échéance, définition du retard.
- `src/domain/ticket-workflow.test.ts` : `checkAssign`, chaque refus.
- `tests/integration/queue.test.ts` : accès par rôle, ordre réel, chaque
  filtre, attribution puis passage en cours, historique, refus, pause et
  report de l'échéance.

## Limites connues

- Pas de réattribution à un collègue : un ticket assigné ne peut changer de
  technicien que par l'administration (incrément 6).
- Le délai SLA est en heures pleines (24 h sur 24), pas en heures ouvrées.
- La file ne se met pas à jour toute seule : un rechargement de la page
  montre les tickets arrivés entre-temps.
