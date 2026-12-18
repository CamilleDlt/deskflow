#!/usr/bin/env bash
# Lance le seed (catégories, politiques SLA, comptes de démo) en production,
# dans le conteneur web déjà démarré. Rejouable sans risque.
#
# Usage sur le VPS : /opt/deskflow/seed.sh
# Prérequis : une ligne SEED_PASSWORD=... dans /opt/deskflow/.env
set -euo pipefail
cd /opt/deskflow

SEED_PASSWORD=$(grep '^SEED_PASSWORD=' .env | cut -d= -f2- || true)
if [ -z "${SEED_PASSWORD}" ]; then
  echo "SEED_PASSWORD manquant dans /opt/deskflow/.env" >&2
  exit 1
fi

# « -e SEED_PASSWORD » sans valeur : docker reprend la variable exportée,
# le mot de passe n'apparaît donc pas dans la ligne de commande (ps, historique).
export SEED_PASSWORD
docker compose exec -T -e SEED_PASSWORD web node seed.cjs
