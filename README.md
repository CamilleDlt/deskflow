# DeskFlow

[![CI/CD](https://github.com/CamilleDlt/deskflow/actions/workflows/ci-cd.yml/badge.svg?branch=main)](https://github.com/CamilleDlt/deskflow/actions/workflows/ci-cd.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![PostgreSQL 17](https://img.shields.io/badge/PostgreSQL-17-336791)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)

Application interne de support (helpdesk) : un employé déclare un incident, un
technicien le traite, un administrateur pilote l'activité et les délais (SLA).

![File d'attente des techniciens](docs/captures/file-attente.png)

## Fonctionnalités

| Rôle | Ce qu'il peut faire |
|---|---|
| **Demandeur** | Créer un ticket, suivre son avancement, répondre, clôturer ou rouvrir |
| **Technicien** | File d'attente triée par retard, priorité et échéance ; prise en charge, notes internes, mise en attente |
| **Admin** | Tableau de bord, export CSV, comptes, catégories et délais SLA |
| **Tous** | Profil, mot de passe, jetons d'accès API |

| Détail d'un ticket | Tableau de bord |
|---|---|
| ![Détail d'un ticket](docs/captures/detail-ticket.png) | ![Tableau de bord](docs/captures/tableau-de-bord.png) |
| **Administration** | **Profil et jetons API** |
| ![Administration](docs/captures/administration.png) | ![Profil](docs/captures/profil.png) |

## Démarrer en local

Prérequis : Node.js 26 et Docker.

```bash
npm install
docker compose -f infra/compose.dev.yml up -d   # PostgreSQL sur localhost:15432
npm run dev                                     # http://localhost:3000, applique les migrations
npm run db:seed                                 # catégories, délais SLA, comptes de démo
```

Le fichier `.env.local` contient l'adresse de la base :

```
DATABASE_URL=postgres://deskflow:deskflow@localhost:15432/deskflow
```

Comptes et mots de passe de démonstration :
[docs/donnees-initiales.md](docs/donnees-initiales.md).

## Utiliser l'API

Générez un jeton depuis « Mon profil », puis :

```bash
curl -H "Authorization: Bearer dfk_xxxx.yyyy" http://localhost:3000/api/tickets
```

Détails : [docs/profil-et-jetons.md](docs/profil-et-jetons.md).

## Tests

```bash
npm run lint
npm test                   # règles métier, sans base
npm run test:integration   # routes API sur une vraie base PostgreSQL
```

La CI lance ces tests à chaque pull request. Un push sur `main` construit
l'image Docker et la déploie sur le VPS, avec retour arrière automatique en cas
d'échec.

## Documentation

Tout est dans [docs/](docs/README.md) : architecture, authentification, cycle
de vie des tickets, base de données, exploitation, évolutions prévues.
