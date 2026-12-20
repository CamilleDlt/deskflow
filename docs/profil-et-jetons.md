# Profil et jetons API

Écran « Mon profil » (`/profile`), ouvert à tous les rôles depuis le bas du
menu. Critère de l'incrément 7 : **un jeton API permet d'appeler
`GET /api/tickets` avec `Authorization: Bearer`.**

## Informations et mot de passe

- **Nom et email** : modifiables. L'email est l'identifiant de connexion ;
  409 s'il est déjà pris. Aucun email de vérification n'est envoyé. Le rôle ne
  se change que depuis l'administration.
- **Mot de passe** : l'actuel est exigé, le nouveau fait au moins 12 caractères
  et doit être différent.
  - Les **autres appareils sont déconnectés**, la session en cours continue.
  - Un mauvais mot de passe actuel compte comme un échec de connexion :
    5 échecs en 15 minutes, puis 429.
  - Les jetons API sont conservés : ils se révoquent un par un.

## À quoi sert un jeton API

Un jeton est un mot de passe réservé à un programme (script, futur serveur MCP
de l'assistant IA). Il évite de confier son vrai mot de passe à un outil, se
limite à la lecture si on le souhaite, et se révoque seul.

```bash
curl -H "Authorization: Bearer dfk_xxxx.yyyy" https://<domaine>/api/tickets
```

L'assistant RAG, qui répond à partir de la documentation, n'a pas besoin de
jeton. Le serveur MCP, qui lira et modifiera de vrais tickets, en aura besoin.

## Fonctionnement

| Élément | Choix |
|---|---|
| Format | `dfk_<id>.<secret>` ; `dfk_` permet de reconnaître un jeton oublié dans un fichier |
| Base | table `api_tokens` : `id` et SHA-256 du secret. Le jeton complet n'est affiché qu'**une fois**, à sa création |
| Droits | ceux du propriétaire, relus à chaque requête (rôle, compte actif) |
| Portée | `READ` : lecture seule, toute écriture → 403. `READ_WRITE` : lecture et écriture |
| Durée | pas d'expiration : valable jusqu'à sa révocation |
| Limite | 10 jetons par personne |
| Dernière utilisation | à la minute près |

Fin de vie d'un jeton : révoqué par son propriétaire, ou supprimé quand un
administrateur désactive le compte ou en change le mot de passe.

### Règles de sécurité

- **Actions interdites avec un jeton**, même en écriture : gérer les jetons,
  changer le profil ou le mot de passe, créer ou modifier un compte. Un jeton
  volé ne permet donc pas de s'installer durablement.
- **Un jeton refusé ne retombe jamais sur le cookie** : si l'en-tête
  `Authorization: Bearer` est présent, lui seul compte.
- **Pas de contrôle d'origine avec un jeton** : le CSRF exploite le cookie que
  le navigateur ajoute tout seul ; un jeton, lui, n'est jamais envoyé
  automatiquement.

Code : `src/lib/auth/api-tokens.ts`, `src/lib/auth/guards.ts`,
`src/domain/profile-input.ts`.

## Routes

Toutes demandent une session de navigateur.

| Route | Rôle |
|---|---|
| `PATCH /api/me` | Modifier `{ name, email }` |
| `POST /api/me/password` | Changer `{ currentPassword, newPassword }` |
| `GET /api/me/tokens` | Lister ses jetons, sans les secrets |
| `POST /api/me/tokens` | Créer `{ name, scope }` → 201 avec le jeton complet |
| `DELETE /api/me/tokens/:id` | Révoquer → 204 ; 404 si le jeton n'est pas à soi |

Réponses d'une route appelée avec un jeton : 401 jeton faux ou révoqué,
403 portée ou rôle insuffisant.
