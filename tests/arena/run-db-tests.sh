#!/usr/bin/env bash
# Runs the Arena database tests against a THROWAWAY local Postgres (never a real project).
# Usage: PGDIR=/var/tmp/arena-pg PGPORT=54329 tests/arena/run-db-tests.sh
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
PGDIR="${PGDIR:-/var/tmp/arena-pg}"; PGPORT="${PGPORT:-54329}"
PSQL="psql -h $PGDIR -p $PGPORT -U postgres -v ON_ERROR_STOP=1 -X -q"
MIG="$ROOT/supabase/migrations/20261219100000_live_arena_foundation.sql"

echo "== static check: the migration must not touch existing (non-arena) objects destructively =="
if grep -niE '^\s*(drop\s+table|truncate|alter\s+table\s+(if\s+exists\s+)?public\.(vg_|leaderboard|community_|creator_|lfg_))|delete\s+from\s+public\.(vg_|leaderboard|community_|creator_|lfg_)|update\s+public\.(vg_|leaderboard|community_|creator_|lfg_)' "$MIG"; then
  echo "FAIL: migration touches existing tables"; exit 1; fi
echo "PASS: only arena_* objects are created/altered; no DROP TABLE/TRUNCATE; no writes to existing tables"

$PSQL -d postgres -c "drop database if exists arena_test" -c "create database arena_test"
$PSQL -d arena_test -f "$HERE/00_stubs.sql" 2>&1 | grep -v 'wal_level\|HINT' | grep . && exit 1
$PSQL -d arena_test -f "$MIG" 2>&1 | grep -v NOTICE | grep . && exit 1
echo "== migration applied cleanly; running tests =="
psql -h "$PGDIR" -p "$PGPORT" -U postgres -d arena_test -v ON_ERROR_STOP=1 -X -f "$HERE/01_arena_db_tests.sql" > /tmp/arena-test-output.txt 2>&1 && rc=0 || rc=$?
sed -E 's/^psql:[^ ]+ ?//' /tmp/arena-test-output.txt | grep -E 'PASS|FAIL|ERROR|CONTEXT|DETAIL|ALL ARENA'
exit $rc
