#!/bin/sh
set -eu
cd /src/connectors
pip install -q --no-cache-dir "PyYAML>=6,<7" "pytest>=8" "pytest-cov>=5"
python -m pytest -q --cov=durin_connectors --cov-config=pyproject.toml --cov-fail-under=80
cd /src
bash scripts/validate/validate.sh
bash scripts/validate/secret-scan.sh --selftest
bash scripts/validate/secret-scan.sh
