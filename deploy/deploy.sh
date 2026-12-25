#!/usr/bin/env bash
# Runs on the VM: deploy.sh <image-tag> <image-prefix> <key-vault-name>
set -euo pipefail
umask 077
cd "$(dirname "$0")"
TAG=$1 PREFIX=$2 VAULT=$3
json() { python3 -c "import sys,json; sys.stdout.write(json.load(sys.stdin)['$1'])"; }

# 1. Read secrets from Key Vault using the VM's own identity (no password stored).
TOKEN=$(curl -fsS -H Metadata:true \
  "http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&resource=https%3A%2F%2Fvault.azure.net" \
  | json access_token)
curl -fsS -H "Authorization: Bearer $TOKEN" \
  "https://$VAULT.vault.azure.net/secrets/backend-env?api-version=7.4" \
  | json value > backend.env.new
cp backend.env backend.env.previous 2>/dev/null || true
mv backend.env.new backend.env

compose() { docker compose --env-file "$1" -f docker-compose.prod.yml "${@:2}"; }

# 2. Download the new images before touching what is running.
printf 'IMAGE_TAG=%s\nIMAGE_PREFIX=%s\n' "$TAG" "$PREFIX" > next.env
compose next.env pull
cp release.env previous.env 2>/dev/null || true
mv next.env release.env

# 3. Start, wait until healthy, and reload Caddy in case the Caddyfile changed.
if compose release.env up -d --wait --wait-timeout 180 --remove-orphans &&
  compose release.env exec -T caddy caddy reload --config /etc/caddy/Caddyfile; then
  docker image prune -af --filter "until=168h" --filter "label=app.pure-note=true" || true
  exit 0
fi

echo "Deploy failed"
compose release.env logs --tail=50
if [ -f previous.env ]; then
  echo "Rolling back"
  cp previous.env release.env
  cp backend.env.previous backend.env 2>/dev/null || true
  compose release.env up -d --wait --wait-timeout 180
fi
exit 1
