#!/usr/bin/env bash
# Sobe um Postgres temporário, aplica as migrações do PRO e roda um teste (padrão: tests/pro/rls_test.sql).
# Uso: bash tests/pro/rls.sh [tests/pro/rls_segunda_conta.sql]
set -euo pipefail
PG=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
D=$(mktemp -d)
chown -R postgres "$D" 2>/dev/null || true
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }
run "$PG/initdb -D $D/db -U postgres -A trust >/dev/null"
run "$PG/pg_ctl -D $D/db -o '-p 55432 -k $D' -l $D/log -w start >/dev/null"
trap 'run "$PG/pg_ctl -D $D/db -m fast stop >/dev/null"; rm -rf "$D"' EXIT
cd "$(dirname "$0")/../.."
SQL=${1:-tests/pro/rls_test.sql}
run "psql -h $D -p 55432 -U postgres -d postgres -q -v ON_ERROR_STOP=1 -f $SQL" 2>&1 | grep -E "NOTICE|TODOS|ERROR|FALHOU" | sed 's/^.*NOTICE:  /  /'
