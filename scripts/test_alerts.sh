#!/usr/bin/env bash
# Check the Prometheus and Alertmanager files, test the alert rules, and check that each has a guide.
set -euo pipefail
cd "$(dirname "$0")/.."

prometheus=$(sed -n 's/.*image: \(prom\/prometheus:.*\)/\1/p' compose.yaml)
alertmanager=$(sed -n 's/.*image: \(prom\/alertmanager:.*\)/\1/p' compose.yaml)

docker run --rm --volume "$PWD/deploy/prometheus:/rules:ro" --workdir /rules --entrypoint sh "$prometheus" \
  -c 'promtool check config prometheus.yml && promtool test rules alerts.test.yml'
docker run --rm --volume "$PWD/deploy/alertmanager:/etc/alertmanager:ro" --entrypoint amtool "$alertmanager" \
  check-config /etc/alertmanager/alertmanager.yml

sed -n 's/.*- alert: //p' deploy/prometheus/alerts.yml | while read -r alert; do
  grep -qx "## $alert" docs/incidents.md || { echo "docs/incidents.md has no section for $alert" >&2; exit 1; }
done
echo "every alert has a guide"
