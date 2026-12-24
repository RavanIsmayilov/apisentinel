# Incident guide

What to do when an alert fires. Prometheus evaluates the rules in
[alerts.yml](../deploy/prometheus/alerts.yml), and Alertmanager sends each alert with a link to its section here.

## First five minutes

1. **Confirm it.** Open the Grafana dashboard. Is one endpoint affected, or all of them?
2. **Say it.** Tell the team what is broken, since when, and that you are looking at it.
3. **Limit it.** If a deploy or config change happened just before, roll it back first and investigate later.
4. **Escalate** when you have no cause after 15 minutes, or at once when data may be lost or exposed.
5. **Write down** times and commands as you go. You need them for the [report](#incident-report).

```bash
alias lab='docker compose --env-file .env.lab'
lab ps --all                           # what is running, restarting or stopped
lab logs --since 15m api | grep -E '"level": "(warning|error)"|Traceback'
curl -s localhost:8000/api/v1/ready    # 503 means that the database is unreachable
```

An alert carries a monitor ID. Find the endpoint behind it, and why its last checks failed:

```bash
lab exec db psql -U apisentinel -c "select name, target_url, current_state from monitors where id = 'ID'"
lab exec db psql -U apisentinel -c "select started_at, http_status_code, failure_category, failure_message
  from check_results where monitor_id = 'ID' and not success order by started_at desc limit 5"
```

## MonitorDown

Several checks in a row failed. The `failure_category` from the query above says where to look:

| Category | Look at |
| --- | --- |
| `dns_failure`, `connection_failure` | DNS record, firewall, whether the service runs. The message says when the SSRF guard blocked the address. |
| `tls_failure` | Certificate expiry: `openssl s_client -connect HOST:443 -servername HOST </dev/null \| openssl x509 -noout -dates` |
| `timeout` | Load on the service, or packets dropped on the way |
| `unexpected_status` | Logs of the monitored service |
| `content_assertion_failure` | The service answers, but not with the expected body. Was there a deploy? |
| `internal_check_failure` | A bug in APISentinel itself. Read the message and the API logs. |

## MonitorErrorLimit

More than 5% of the checks failed in the last hour, although the endpoint may be up right now. Look for a
pattern in the `started_at` column: regular intervals point to a scheduled job, random ones to one bad instance
behind a load balancer.

## MonitorSlow

The slowest 5% of the answers take more than 2 seconds. Compare endpoints on the dashboard. If all of them
became slow together, the problem is the network or the host of APISentinel.

## ApiDown

Prometheus cannot reach the app. Nothing is monitored until it is back, so treat this first.

```bash
lab ps --all api db
lab logs --tail 50 api
lab up --detach --wait api
```

If the app exits at start, the last log lines name the reason: usually the database or a missing variable.

## ApiErrors

More than 5% of the API requests end in a 5xx status. Find the route, then its stack trace:

```bash
curl -s localhost:9090/api/v1/query --data-urlencode \
  'query=sum by (route) (rate(apisentinel_http_requests_total{status=~"5.."}[5m])) > 0'
lab logs --since 15m api | grep -B 2 -A 30 Traceback
```

## SchedulerInactive

One process holds a PostgreSQL lock and runs the checks. A standby takes over within 10 seconds, so this
alert means that something else holds the lock. Find the session:

```bash
lab exec db psql -U apisentinel -c "select a.pid, a.client_addr, a.backend_start from pg_locks l
  join pg_stat_activity a using (pid) where l.locktype = 'advisory' and l.granted"
```

If its process no longer exists, end the session with `select pg_terminate_backend(PID)`.

## NotificationsFailing

A webhook was given up after all retries, so somebody was not told about an incident. Tell them yourself, then:

```bash
lab exec db psql -U apisentinel -c "select c.name, d.event_type, d.last_response_status, d.last_error
  from notification_deliveries d join notification_channels c on c.id = d.channel_id
  where d.status = 'exhausted' order by d.created_at desc limit 5"
```

## Incident report

Write it within two days, and describe systems, not people.

```markdown
# YYYY-MM-DD: what broke

- **Impact:** who noticed what, for how long
- **Detected by:** alert or person, and how long after the start
- **Cause:** the change or condition that started it, and why it was possible

| Time (UTC) | Event |
| --- | --- |
| 10:02 | ... |

**What helped, what did not:** ...

| Action | Owner | Due |
| --- | --- | --- |
```
