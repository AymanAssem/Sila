#!/usr/bin/env bash
# Runs migrations + seed + pgTAP tests on a plain PostgreSQL (no Docker).
# Usage: PGHOST=/tmp PGPORT=5432 PGUSER=postgres scripts/test-db-local.sh
# With the Supabase CLI available, prefer: supabase db start && supabase test db
set -euo pipefail
cd "$(dirname "$0")/../supabase"
DB=sila_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
P="psql -q -v ON_ERROR_STOP=1 -d $DB"
$P -f local/supabase_stub.sql
for f in migrations/*.sql; do $P -f "$f"; done
$P -f seed.sql
if command -v pg_prove >/dev/null; then
  pg_prove -d "$DB" tests/*.sql
else
  for f in tests/*.sql; do $P -f "$f"; done
fi
