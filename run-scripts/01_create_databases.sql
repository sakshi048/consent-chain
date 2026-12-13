-- Run ONCE. bank_service_db ko bank_service_table_scheme.sql khud CREATE karti hai,
-- isliye yahan sirf drop karte hain. Aggregator ke tables Hibernate (ddl-auto=update) banata hai.
DROP DATABASE IF EXISTS aggregator_service_db;
DROP DATABASE IF EXISTS bank_service_db;
CREATE DATABASE aggregator_service_db CHARACTER SET utf8mb4;
