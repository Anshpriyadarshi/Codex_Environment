#!/usr/bin/env bash
# Use an isolated temporary database even if the developer's demo is running.
set -euo pipefail
cd "$(dirname "$0")"
export ODOO=${ODOO:-/tmp/odoo-18.0}
if [[ ! -x "$ODOO/.venv/bin/python" ]]; then
  echo "Run ./setup.sh first or set ODOO to the prepared Odoo 18 directory." >&2
  exit 1
fi
exec "$ODOO/.venv/bin/python" test-local.py
