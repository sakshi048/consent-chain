#!/usr/bin/env bash
# Usage: MYSQL_PWD=yourpass ./setup-db.sh /path/to/consent-chain [mysql_user]
set -euo pipefail
REPO="${1:?repo root path do}"; U="${2:-root}"; D="$REPO/docs/databaseScripts"
mysql -u "$U" < "$(dirname "$0")/01_create_databases.sql"
mysql -u "$U" < "$D/bank_service_table_scheme.sql"
mysql -u "$U" < "$D/bank_data_seed.sql"
echo "OK. Aggregator tables Spring Boot start par khud banenge."
