# Données initiales (seed)

Le script `src/db/seed.ts` remplit une base vide avec ce qui est nécessaire pour
utiliser l'application. Il est **rejouable sans risque** : chaque insertion
ignore les lignes déjà présentes (`ON CONFLICT DO NOTHING`), rien n'est
dupliqué ni écrasé. Il ne crée pas de tickets.

## Contenu

**Catégories** : Matériel, Logiciel, Accès, Réseau.

**Politiques SLA** (en heures pleines) :

| Priorité | Prise en charge | Résolution |
|---|---|---|
| Critique | 15 min | 4 h |
| Haute | 1 h | 8 h |
| Normale | 4 h | 2 jours |
| Basse | 8 h | 5 jours |

**Comptes de démonstration** (aucun email n'est envoyé à ces adresses) :

| Email | Rôle |
|---|---|
| `admin@app-deskflow.fr` | ADMIN |
| `technicien@app-deskflow.fr` | AGENT |
| `client1@app-deskflow.fr` | EMPLOYEE |
| `client2@app-deskflow.fr` | EMPLOYEE |
| `client3@app-deskflow.fr` | EMPLOYEE |

## Mots de passe

- **En développement** : `MDP` suivi de l'email, par exemple
  `MDPadmin@app-deskflow.fr`.
- **En production** : la valeur de `SEED_PASSWORD`, la même pour les 5 comptes.
  Elle est rangée dans `/opt/deskflow/.env` sur le VPS, jamais dans Git. Sans
  elle, le seed s'arrête avant d'écrire quoi que ce soit.

Changer `SEED_PASSWORD` après un premier seed ne modifie pas les comptes déjà
créés.

## Lancer le seed

En local (lit `.env.local`) :

```bash
npm run db:seed
```

En production, sur le VPS, une fois l'image déployée :

```bash
/opt/deskflow/seed.sh
```

`infra/seed.sh` lit `SEED_PASSWORD` dans `.env` et lance `node seed.cjs` dans
le conteneur `web`. Le mot de passe passe par une variable d'environnement, pas
par la ligne de commande.

## Construction pour la production

L'image Docker standalone ne contient ni `src/` ni `tsx`. Le seed est donc
compilé en un seul fichier par esbuild (`npm run build:seed` →
`dist/seed.cjs`) pendant la construction de l'image. `@node-rs/argon2`, binaire
natif, ne peut pas être inclus dans ce fichier : le `Dockerfile` copie son
dossier `node_modules/@node-rs` à côté.
