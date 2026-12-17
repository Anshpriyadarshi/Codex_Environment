#!/bin/bash
set -eu
cd "$(dirname "$0")"
ODOO=${ODOO:-/tmp/odoo-18.0}
PG="$PWD/node_modules/@embedded-postgres/linux-x64/native/bin"
DBDIR=${DBDIR:-/tmp/parkdb}
if [[ ! -f "$DBDIR/PG_VERSION" ]]; then
 "$PG/initdb" -D "$DBDIR" -A trust -U agent --locale=C -E UTF8
fi
"$PG/pg_ctl" -D "$DBDIR" status >/dev/null || "$PG/pg_ctl" -D "$DBDIR" -l "$DBDIR/server.log" -o "-k $DBDIR -h '' -p 5444" start
export PARK_DEMO=${PARK_DEMO-$(cat "$DBDIR/demo-key" 2>/dev/null || (umask 077; openssl rand -hex 24 | tee "$DBDIR/demo-key"))}
if [[ ${1:-} == shell ]]; then command=(shell); shift; else command=(); fi
exec "$ODOO/.venv/bin/python" "$ODOO/odoo-bin" "${command[@]}" --addons-path="$ODOO/addons,$PWD" --db_host="$DBDIR" --db_port=5444 --db_user=agent -d parkpilot --data-dir="${ODOO_DATA:-$HOME/.local/share/Odoo}" --db-filter='^parkpilot$' --no-database-list --without-demo=all --http-port=8069 "$@"
