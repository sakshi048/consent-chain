#!/usr/bin/env bash
# Fresh local demo only. Provide the three DEMO_BANK_*_PASSWORD values in the environment.
set -euo pipefail
repo="${1:?Pass the repository root}"
client=(mysql --protocol=TCP -h127.0.0.1 -u "${2:-root}")
existing=$("${client[@]}" -Nse "SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name IN ('bank_service_db','aggregator_service_db')")
[[ "$existing" == 0 ]] || { echo 'Use a fresh local MySQL instance.' >&2; exit 1; }
cd "$repo"
: "${DEMO_BANK_RAMLAL_PASSWORD:?}" "${DEMO_BANK_ANITA_PASSWORD:?}" "${DEMO_BANK_VIKRAM_PASSWORD:?}"
mvn -q -f bank-service/pom.xml dependency:build-classpath -Dmdep.outputFile=target/demo-classpath
hashes=$(printf '%s\n' "$DEMO_BANK_RAMLAL_PASSWORD" "$DEMO_BANK_ANITA_PASSWORD" "$DEMO_BANK_VIKRAM_PASSWORD" |
  java -cp "$(cat bank-service/target/demo-classpath)" run-scripts/LocalPasswords.java)
mapfile -t pass <<< "$hashes"
[[ ${#pass[@]} == 3 ]]
for hash in "${pass[@]}"; do [[ $hash =~ ^\$2[aby]\$[0-9]{2}\$[./a-zA-Z0-9]{53}$ ]] || exit 1; done
"${client[@]}" < run-scripts/01_create_databases.sql
"${client[@]}" < docs/databaseScripts/bank_service_table_scheme.sql
{
  printf "SET @cc_ramlal_hash='%s', @cc_anita_hash='%s', @cc_vikram_hash='%s';\n" "${pass[@]}"
  cat docs/databaseScripts/bank_data_seed.sql
} | "${client[@]}"
