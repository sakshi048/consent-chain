#!/bin/bash
# Sourced only on first initialization of an empty MySQL volume.
for password in "$AA_DB_PASSWORD" "$BANK_DB_PASSWORD"; do
    [[ "$password" =~ ^[a-f0-9]{64}$ ]] || { echo "Expected generated database credentials" >&2; exit 1; }
done
MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql --protocol=socket -uroot <<SQL
CREATE DATABASE aggregator_service_db CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE DATABASE bank_service_db CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE USER 'aggregator'@'%' IDENTIFIED BY '$AA_DB_PASSWORD';
CREATE USER 'bank'@'%' IDENTIFIED BY '$BANK_DB_PASSWORD';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON aggregator_service_db.* TO 'aggregator'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES ON bank_service_db.* TO 'bank'@'%';
SQL
