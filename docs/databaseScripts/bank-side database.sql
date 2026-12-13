USE bank_service_db;
SHOW TABLES;

SELECT id, request_id, customer_pan, purpose, data_scope, consent_id, status, created_at
FROM data_requests
ORDER BY created_at DESC;

SELECT consent_id, purpose, data_scope, status, valid_till
FROM consent_artefacts
ORDER BY id DESC;

SELECT id, customer_id, bank_name, RIGHT(account_number, 4) AS account_last4, ifsc
FROM accounts
ORDER BY id;