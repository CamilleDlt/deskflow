# Évolutions prévues

Évolutions repérées pendant le MVP et volontairement reportées après la mise en
place de l'assistant (RAG) : elles serviront à valider le flux « on change
l'application et sa documentation, l'assistant répond avec la nouvelle
version ».

## 1. Retrouver les tickets traités (techniciens)

**Constat.** La file d'attente ne contient que les tickets ouverts (Nouveau,
En cours, En attente). Dès qu'un technicien marque un ticket résolu, puis que
le demandeur le clôture, le ticket disparaît de son espace de travail.
« Mes tickets » ne montre que les tickets qu'il a lui-même créés. Il ne peut
retrouver un ticket traité que s'il connaît son numéro (`/tickets/42`).

**Solution proposée.** Un onglet **« Traités »** dans la file d'attente :

- tickets Résolus et Clôturés dont il est le technicien, du plus récent au
  plus ancien (date de résolution) ;
- mêmes filtres de catégorie et même pagination que la file ;
- colonne « Délai respecté / dépassé » à la place de l'échéance ;
- option « Tous les techniciens » pour retrouver un ticket traité par un
  collègue (même problème déjà résolu).

Côté technique : un filtre `treated` dans `src/domain/queue.ts`, une requête
dédiée dans `src/lib/queue.ts` (statuts RESOLU et CLOTURE, tri par
`resolved_at` décroissant), et un onglet de plus sur `/queue`.

**Alternative écartée.** Ajouter « Assignés à moi » dans « Mes tickets » :
cet écran est pensé pour le demandeur (compteurs « En attente de votre
réponse », etc.) ; y mélanger les deux points de vue le rendrait confus.

## 2. Fusionner « M'assigner » et « Prendre en charge »

**Constat.** Les deux boutons attribuent le ticket au technicien ; seul
« Prendre en charge » le passe En cours. Un ticket sans technicien étant
presque toujours « Nouveau », la nuance sert peu et les deux boutons
apparaissent côte à côte sur le détail.

**Solution proposée.** Ne garder que « Prendre en charge » (attribue et passe
En cours), dans la file comme sur le détail.
