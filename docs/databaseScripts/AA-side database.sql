USE aggregator_service_db;
SHOW TABLES;

SELECT id, username, email, role, pan_number
FROM aa_users
ORDER BY id;

SELECT request_id, user_id, fiu_id, purpose, data_scopes, consent_id, status, created_at
FROM aa_data_requests
ORDER BY created_at DESC;

SELECT consent_id, request_id, fiu_id, purpose, status, created_at, expires_at
FROM consents
ORDER BY created_at DESC;

SELECT consent_id, event_type, status, transaction_hash, created_at,
       canonical_payload IS NOT NULL AS has_canonical_payload
FROM blockchain_audit_events
ORDER BY created_at DESC;

SELECT id, user_id, bank_name, RIGHT(account_number, 4) AS account_last4, status, linked_at
FROM linked_bank_accounts
ORDER BY id;