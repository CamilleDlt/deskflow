#!/usr/bin/env bash
set -euo pipefail
cd /opt/deskflow
NEW_TAG="$1"
PREV_TAG=$(grep '^IMAGE_TAG=' .env | cut -d= -f2)
DOMAIN=$(grep '^DOMAIN=' .env | cut -d= -f2)

sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${NEW_TAG}/" .env
docker compose pull web
docker compose up -d --remove-orphans

for i in $(seq 1 24); do
  if curl -fsS "https://${DOMAIN}/api/health" > /dev/null; then
    echo "Déploiement réussi : ${NEW_TAG}"
    docker image prune -f
    exit 0
  fi
  sleep 5
done

echo "Échec, retour à ${PREV_TAG}"
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${PREV_TAG}/" .env
docker compose up -d
exit 1