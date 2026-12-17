#!/usr/bin/env bash
# Private Linux x86-64 demo only. Run as an unprivileged user.
set -euo pipefail
cd "$(dirname "$0")"
ODOO=${ODOO:-/tmp/odoo-18.0}
export ODOO
if [[ ! -f "$ODOO/odoo-bin" ]]; then
    work=$(mktemp -d)
    rev=b9b673cba4ee3c0129a1133af4b2296beac16331
    curl --fail --location --retry 2 "https://codeload.github.com/odoo/odoo/zip/$rev" -o "$work/source.zip"
    unzip -q "$work/source.zip" -d "$work"
    test ! -e "$ODOO"
    mv "$work/odoo-$rev" "$ODOO"
fi
if [[ ! -x "$ODOO/.venv/bin/python" ]]; then
    uv venv --python 3.12 "$ODOO/.venv"
fi
requirements=$(mktemp)
grep -vE 'python-ldap|psycopg2|rl-renderPM' "$ODOO/requirements.txt" > "$requirements"
uv pip install --python "$ODOO/.venv/bin/python" -r "$requirements" psycopg2-binary==2.9.13
npm ci
(cd node_modules/@embedded-postgres/linux-x64 && node scripts/hydrate-symlinks.js)
npm run build
./run.sh -i parkpilot --stop-after-init --no-http
./run.sh shell --no-http < demo.py
