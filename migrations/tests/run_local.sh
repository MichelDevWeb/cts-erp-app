#!/usr/bin/env bash
# Chạy schema (đã gồm 012, 013) + bộ test bảo mật 012 và test 013 trên một PostgreSQL cục bộ (16+).
# Cách dùng:  PGHOST=... PGPORT=... PGUSER=postgres ./migrations/tests/run_local.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${DB:-cts_erp_security_test}
export PGOPTIONS='-c check_function_bodies=off'
psql -q -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f migrations/tests/supabase_stubs.sql
# supabase_vault chỉ có trên Supabase: bỏ dòng CREATE EXTENSION, stub đã tạo schema vault
sed '/CREATE EXTENSION IF NOT EXISTS supabase_vault/d' migrations/consolidated/00_full_schema_fresh_install.sql \
  | psql -q -v ON_ERROR_STOP=1 -d "$DB" 2>&1 | grep -v -i notice || true
psql -q -d "$DB" -f migrations/tests/012_p0_security_test.sql 2>&1 | grep -v -i notice
psql -q -d "$DB" -f migrations/tests/013_tenant_legal_info_test.sql 2>&1 | grep -v -i notice
