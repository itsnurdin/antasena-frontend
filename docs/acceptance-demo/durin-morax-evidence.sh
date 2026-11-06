#!/bin/sh
set -eu
pip install -q --no-cache-dir "PyYAML>=6,<7"
cd /src/connectors
plan_rc=0
jobs_rc=0
python -m durin_connectors.morax.cli plan --tree /extra > /tmp/plan.json || plan_rc=$?
python -m durin_connectors.morax.jobs --tree /extra > /tmp/jobs.json || jobs_rc=$?
printf 'plan rc=%s; job evidence rc=%s\n' "$plan_rc" "$jobs_rc"
python - <<'PY'
import json
from pathlib import Path

plan = json.loads(Path("/tmp/plan.json").read_text())
jobs = json.loads(Path("/tmp/jobs.json").read_text())
print("Plan errors:", len(plan.get("errors", [])))
print("Job findings:", len(jobs.get("errors", [])))
print("Resource errors:", len(jobs.get("resourceErrors", [])))
PY
test "$plan_rc" -eq 0 && test "$jobs_rc" -eq 0
