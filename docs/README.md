# Documentation DeskFlow

DeskFlow est une application interne de support (helpdesk) : un employé déclare
un incident, un technicien le traite, un administrateur pilote l'activité et
les délais (SLA).

Stack : Next.js 16 (App Router), PostgreSQL 17, Drizzle ORM, Tailwind CSS 4,
Vitest, Docker. Déploiement continu sur un VPS via GitHub Actions.

## Fiches

| Fiche | Contenu |
|---|---|
| [architecture.md](architecture.md) | Organisation du code en couches, arborescence |
| [authentification.md](authentification.md) | Sessions, connexion, captcha, limitation, contrôle d'accès |
| [tickets.md](tickets.md) | Création d'un ticket, échéance SLA, liste « Mes tickets » |
| [cycle-de-vie.md](cycle-de-vie.md) | Statuts, qui peut faire quoi, échanges et notes internes, détail d'un ticket |
| [file-attente.md](file-attente.md) | File d'attente des techniciens, attribution, pause du délai SLA |
| [administration.md](administration.md) | Comptes, catégories, délais SLA, tableau de bord et export CSV |
| [profil-et-jetons.md](profil-et-jetons.md) | Profil, changement de mot de passe, jetons d'accès API |
| [evolutions.md](evolutions.md) | Évolutions prévues après la mise en place de l'assistant |
| [base-de-donnees.md](base-de-donnees.md) | Tables, types énumérés, règles des migrations |
| [donnees-initiales.md](donnees-initiales.md) | Script seed, comptes de démonstration, lancement en production |
| [interface.md](interface.md) | Thème visuel, mise en page, composants de base |
| [exploitation.md](exploitation.md) | Déploiement, fichiers du VPS, commandes utiles |

## Avancement

| Incrément | État |
|---|---|
| 1. Fondations : schéma, seed, mise en page, composants | Livré |
| 2. Authentification par session | Livré |
| 3. Créer et suivre ses tickets | Livré |
| 4. Détail et cycle de vie d'un ticket | Livré |
| 5. File d'attente technicien | Livré |
| 6. Administration et tableau de bord | Livré |
| 7. Profil, jetons API et finitions | Livré |
