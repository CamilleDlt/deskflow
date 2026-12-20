# Authentification

Connexion par email et mot de passe, avec une **session stockée en base** et un
cookie. Pas de JWT : supprimer la ligne de la session suffit à déconnecter
quelqu'un immédiatement. Implémentation inspirée du guide « Basic session
implementation » de Lucia.

## Connexion (`POST /api/auth/login`)

Corps JSON : `{ email, password, altcha }`. Les contrôles s'enchaînent dans cet ordre :

| # | Contrôle | Refus |
|---|---|---|
| 1 | En-tête `Origin` identique au site (CSRF) | 403 |
| 2 | Email et mot de passe présents | 400 |
| 3 | Captcha ALTCHA valide, non expiré, jamais utilisé | 400 |
| 4 | Moins de 5 échecs pour cet email et moins de 20 pour cette IP en 15 min | 429 + `Retry-After` |
| 5 | Mot de passe juste (Argon2id) et compte actif | 401, échec enregistré |
| 6 | Session créée, réussite enregistrée, cookie posé | 200 |

Un email inconnu, un mauvais mot de passe et un compte désactivé reçoivent la
**même réponse, dans le même temps** : pour un email inconnu, un hash factice
est quand même vérifié. Impossible de savoir quels emails ont un compte.

Les tentatives refusées aux étapes 1 à 4 ne sont pas enregistrées : un attaquant
ne peut pas prolonger le blocage du compte de quelqu'un d'autre.

## Jeton et session

| Élément | Choix |
|---|---|
| Jeton | `<id>.<secret>`, 24 caractères aléatoires chacun (120 bits) |
| Base | table `sessions` : `id` et SHA-256 du secret ; le jeton complet n'est jamais stocké |
| Vérification | recherche par `id`, comparaison du hash en temps constant (`timingSafeEqual`) |
| Durée | 7 jours ; prolongée de 7 jours quand il en reste moins de 3 |
| Invalidation | session expirée ou compte désactivé : ligne supprimée à la lecture |
| Cookie | `session_token`, `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` en production |

Fichiers : `src/lib/auth/token.ts`, `session.ts`, `cookie.ts`,
`src/domain/session-policy.ts`.

Un outil sans navigateur utilise un **jeton API** à la place du cookie :
voir [profil-et-jetons.md](profil-et-jetons.md).

## Contrôles à chaque requête

| Couche | Fichier | Rôle |
|---|---|---|
| Proxy | `src/proxy.ts` | Pas de cookie → redirection vers `/login?next=…`. Ne lit pas la base : c'est un confort. Repousse aussi l'expiration du cookie à chaque navigation. |
| Pages | `src/lib/auth/page-guards.ts` | `requirePageUser()` (layout `(authenticated)`) valide la session en base, sinon `/login` ; `requirePageRole()` renvoie vers l'accueil si le rôle ne suffit pas. |
| Routes API | `src/lib/auth/guards.ts` | `requireUser()` → 401, `requireRole()` → 403, `assertSameOrigin()` → 403. `requireSession()` et `requireSessionRole()` refusent en plus les jetons API (actions sensibles). `handleRoute()` transforme ces erreurs en réponses JSON `{ error }`. |

Le menu est filtré selon le rôle (`navForRole`), mais masquer un lien n'est
jamais une protection : chaque page et chaque route vérifie elle-même.

## Routes

| Route | Accès | Rôle |
|---|---|---|
| `GET /api/auth/challenge` | public | Défi ALTCHA à résoudre |
| `POST /api/auth/login` | public | Connexion |
| `POST /api/auth/logout` | public | Supprime la session et efface le cookie |
| `GET /api/auth/me` | connecté | Utilisateur courant |
| `PATCH /api/me`, `POST /api/me/password`, `/api/me/tokens` | session | Profil, mot de passe, jetons API (voir [profil-et-jetons.md](profil-et-jetons.md)) |
| `GET /api/users` | ADMIN | Liste des comptes (première route protégée par rôle) |
| `POST /api/users`, `PATCH /api/users/:id` | ADMIN | Créer, modifier, désactiver un compte (voir [administration.md](administration.md)) |

## Captcha ALTCHA

Auto-hébergé, sans service tiers ni cookie. Le navigateur demande un défi signé
(HMAC) et le résout par preuve de travail (PBKDF2, 0,3 à 1 s). Le serveur
vérifie la signature, l'expiration (5 min) et qu'il n'a jamais servi (mémoire,
10 000 défis au plus). Le formulaire résout un nouveau défi à chaque tentative.

`ALTCHA_HMAC_SECRET` est obligatoire en production (l'application refuse de
servir des défis sans lui).

## Limitation des tentatives

| Compteur | Seuil | Remise à zéro |
|---|---|---|
| Par email | 5 échecs en 15 min | par une connexion réussie |
| Par IP | 20 échecs en 15 min | jamais (seul le temps l'efface) |

Seuls les échecs comptent pour l'IP : plusieurs collègues derrière la même box
ne se bloquent pas en se connectant normalement. L'IP vient de l'en-tête
`X-Forwarded-For` posé par Caddy ; le port de l'application n'est pas exposé,
donc l'en-tête ne peut pas être falsifié depuis l'extérieur.

## Tests

- Unitaires (`npm test`) : jetons, politique de session, limitation, captcha,
  cookie, contrôle d'origine, redirection sûre.
- Intégration (`npm run test:integration`) : les vraies routes sur une vraie
  base PostgreSQL (connexion, déconnexion, 401/403, limitation, compte désactivé).
