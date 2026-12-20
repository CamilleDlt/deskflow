# Administration et tableau de bord

Deux écrans réservés aux administrateurs (rôle ADMIN), avec leurs routes API.
Critère de l'incrément 6 : **un compte désactivé ne peut plus se connecter et
ses sessions sont supprimées ; les chiffres du tableau de bord sont justes sur
le jeu de démo.**

## Écran « Administration » (`/admin`)

### Comptes

- **Inviter un utilisateur** : nom, email, rôle et mot de passe initial
  (16 caractères générés, modifiables ; au moins 12). Il n'y a pas d'email
  d'invitation : l'administrateur transmet lui-même le mot de passe.
- **Modifier** : nom, email, rôle, compte actif, nouveau mot de passe
  (laisser vide pour le garder).
- Les emails sont enregistrés en minuscules et uniques (409 si déjà pris).

| Action | Effet |
|---|---|
| Désactiver | Sessions et jetons API supprimés : la personne est déconnectée à sa prochaine action ; toute connexion est refusée (même message qu'un mauvais mot de passe) |
| Réactiver | La personne peut de nouveau se connecter (ses anciens jetons API restent révoqués) |
| Nouveau mot de passe | L'ancien ne marche plus ; sessions et jetons API supprimés |
| Changer de rôle | Effet immédiat, sans déconnexion (le rôle est relu à chaque requête) |

**Protection :** un administrateur ne peut ni désactiver son propre compte ni
se retirer le rôle Admin (409). Il reste donc toujours au moins un
administrateur actif.

Les fenêtres s'ouvrent par l'URL (`/admin?invite`, `/admin?edit=12`) : les
boutons sont de simples liens, et « Retour » du navigateur les ferme.

### Politiques SLA

Pour chaque priorité, délai de prise en charge et de résolution, saisis comme
ils s'affichent : `15 min`, `1 h`, `1 h 30`, `2 j` (aussi `3 jours`,
`4 heures`). Règles : de 1 minute à 30 jours, prise en charge plus courte que
la résolution. **Les nouveaux délais s'appliquent aux tickets créés ensuite** ;
les échéances déjà calculées ne bougent pas.

### Catégories

Ajouter, renommer, supprimer. Une catégorie utilisée par au moins un ticket ne
peut pas être supprimée (409) : on ne perd jamais le classement d'un ticket.
Le bouton de suppression n'apparaît que pour une catégorie jamais utilisée.

## Écran « Tableau de bord » (`/dashboard`)

Période : les **14 derniers jours** ; jours et semaines à l'heure de Paris.

| Indicateur | Calcul |
|---|---|
| Tickets ouverts | Nouveau + En cours + En attente ; « créés depuis lundi » = tickets créés depuis lundi 0 h |
| En retard | Ouverts, délai non suspendu, échéance passée ; dont priorité Critique |
| Temps moyen de résolution | Moyenne (résolution − création) des tickets résolus pendant la période ; tendance comparée aux 14 jours précédents |
| Respect des SLA | Part des tickets résolus pendant la période avant leur échéance ; objectif 90 % |
| Tickets créés par jour | Un bâton par jour, aujourd'hui en violet ; valeur au survol |
| Ouverts par catégorie | Toutes les catégories, même vides, de la plus chargée à la moins chargée |
| Charge par technicien | Tickets ouverts assignés ; temps moyen et respect des SLA sur ses tickets résolus de la période |

« Technicien » : les comptes AGENT actifs, plus tout compte (administrateur,
technicien désactivé) qui a des tickets sur la période.

Le temps moyen compte le temps réel entre création et résolution, pauses
comprises ; le respect des SLA, lui, utilise l'échéance repoussée des pauses.

**Exporter CSV** : les tickets créés pendant la période (n°, titre, catégorie,
priorité, statut, demandeur, technicien, dates, délai respecté). Format Excel
français : séparateur `;`, UTF-8 avec BOM. Une cellule qui commence par
`= + - @` est préfixée d'une apostrophe : un titre de ticket ne peut pas
devenir une formule dans le tableur (injection de formule).

Le calcul est une fonction pure (`computeDashboard`, `src/domain/stats.ts`),
vérifiée sur un jeu de démo fixe où chaque chiffre est compté à la main
(`stats.test.ts`), puis de bout en bout sur une vraie base
(`tests/integration/stats.test.ts`).

## Routes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/users` | ADMIN | Liste des comptes |
| `POST /api/users` | ADMIN | Création `{ name, email, role, password }` → 201 |
| `PATCH /api/users/:id` | ADMIN | Modification partielle `{ name?, email?, role?, active?, password? }` |
| `GET /api/categories` | connecté | Catégories ; l'administrateur reçoit aussi `open` et `total` |
| `POST /api/categories` | ADMIN | Ajout `{ name }` → 201 |
| `PATCH /api/categories/:id` | ADMIN | Renommage `{ name }` |
| `DELETE /api/categories/:id` | ADMIN | Suppression → 204 ; 409 si utilisée |
| `GET /api/sla-policies` | ADMIN | Les quatre politiques |
| `PATCH /api/sla-policies` | ADMIN | `{ policies: [{ priority, takeMinutes, resolveMinutes }] }`, les quatre priorités |
| `GET /api/stats` | ADMIN | Indicateurs du tableau de bord |
| `GET /api/stats/export` | ADMIN | CSV des tickets de la période |

Créer ou modifier un compte demande une session : un jeton API, même celui d'un
administrateur, est refusé (403).

Erreurs de saisie : 400 `{ error, fields }`, un message par champ, affiché
sous le champ concerné.

## Limites connues

- Pas de suppression de compte : on le désactive (ses tickets et son
  historique restent lisibles).
- Pas de réattribution d'un ticket à un autre technicien depuis
  l'administration.
- Le délai de prise en charge est enregistré mais pas encore suivi : seul le
  délai de résolution donne l'échéance et les retards.
