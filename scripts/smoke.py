#!/usr/bin/env python3
"""Break the demo endpoint and follow the alert from the app to Alertmanager and back."""

import json
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.request

API = "http://localhost:8000/api/v1"


def call(method, url, body=None, token=None):
    request = urllib.request.Request(url, method=method)
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", f"Bearer {token}")
    data = json.dumps(body).encode() if body is not None else None
    with urllib.request.urlopen(request, data, timeout=15) as response:
        return json.load(response)


def wait_for(what, check, seconds=90):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        try:
            if check():
                print(f"ok    {what}", flush=True)
                return
        except urllib.error.URLError:
            pass  # The service is still starting.
        time.sleep(2)
    sys.exit(f"FAIL  {what} (waited {seconds} s)")


def lab(command):
    subprocess.run(["scripts/lab.sh", command], check=True, stdout=subprocess.DEVNULL)


def query(expr):
    url = "http://localhost:9090/api/v1/query?query=" + urllib.request.quote(expr)
    return call("GET", url)["data"]["result"]


def main():
    name = f"smoke-{secrets.token_hex(4)}"
    login = {"email": f"{name}@example.com", "password": secrets.token_urlsafe(16)}
    call("POST", f"{API}/auth/register", {**login, "full_name": "Smoke test"})
    token = call("POST", f"{API}/auth/login", login)["access_token"]
    workspace = call("POST", f"{API}/workspaces", {"name": name, "slug": name}, token)["id"]
    base = f"{API}/workspaces/{workspace}"
    monitor = call(
        "POST",
        f"{base}/monitors",
        {
            "name": "demo",
            "target_url": "http://demo:8080/",
            "interval_seconds": 30,
            "incident_confirmation_threshold": 1,
            "recovery_confirmation_threshold": 1,
        },
        token,
    )["id"]

    def state():
        return call("GET", f"{base}/monitors/{monitor}", token=token)["current_state"]

    def incidents():
        items = call("GET", f"{base}/incidents", token=token)["items"]
        return [incident["status"] for incident in items]

    def alerting():
        alerts = call("GET", "http://localhost:9093/api/v2/alerts?active=true")
        return any(a["labels"].get("monitor") == monitor for a in alerts)

    wait_for("Prometheus scrapes the app", lambda: query('up{job="apisentinel"} == 1'))
    wait_for("the demo endpoint is up", lambda: state() == "up")
    try:
        lab("break")
        wait_for("the app sees the outage", lambda: state() == "down")
        wait_for("an incident is open", lambda: incidents() == ["open"])
        wait_for("MonitorDown reaches Alertmanager", alerting)
    finally:
        lab("fix")
    wait_for("the app sees the recovery", lambda: state() == "up")
    wait_for("the incident is resolved", lambda: incidents() == ["resolved"])
    wait_for("the alert is gone", lambda: not alerting(), 420)

    dashboard = call("GET", "http://localhost:3001/api/dashboards/uid/apisentinel")["dashboard"]
    for panel in dashboard["panels"]:
        for target in panel["targets"]:
            query(target["expr"])
    print(f"ok    Grafana has the dashboard, and its {len(dashboard['panels'])} panels have valid queries")


if __name__ == "__main__":
    main()
