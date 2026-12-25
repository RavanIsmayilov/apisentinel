#!/usr/bin/env bash
# Run the local lab: scripts/lab.sh up | smoke | break | fix | down
set -euo pipefail
cd "$(dirname "$0")/.."

compose() { docker compose --env-file .env.lab "$@"; }

make_secrets() {
  if [ -f .env.lab ]; then return; fi
  (umask 077 && cat >.env.lab <<EOF
POSTGRES_PASSWORD=$(openssl rand -hex 16)
JWT_SECRET_KEY=$(openssl rand -hex 32)
ENCRYPTION_KEY=$(openssl rand -base64 32 | tr '+/' '-_')
GRAFANA_PASSWORD=$(openssl rand -hex 16)
EOF
  )
  echo "created .env.lab with random secrets"
}

case "${1:-}" in
  up)
    make_secrets
    # --wait would report the finished migration as a failure, so wait for the API alone.
    compose up --build --detach
    compose up --detach --no-recreate --wait api
    echo "App http://localhost:8000  API http://localhost:8000/docs  Prometheus http://localhost:9090  Alertmanager http://localhost:9093  Grafana http://localhost:3001"
    ;;
  smoke) exec python3 scripts/smoke.py ;;
  # Simulate an outage of the monitored endpoint, and end it.
  break) compose exec demo touch /tmp/broken ;;
  fix) compose exec demo rm -f /tmp/broken ;;
  down) compose down --volumes ;;
  *) echo "usage: $0 up|smoke|break|fix|down" >&2; exit 2 ;;
esac
