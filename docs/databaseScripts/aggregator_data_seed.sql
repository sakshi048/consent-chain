-- Intentionally no workflow rows are pre-seeded for the local demo.
-- The old version of this file inserted an expired sample consent and request
-- (CNS-1024 / REQ-1001) into a legacy schema, which did not match the current
-- JPA entities or request lifecycle. Current aggregator tables are created by
-- Hibernate and demo identities are created through the authenticated API by
-- run-scripts/seed-users.ps1. Create new consents and requests in the UI.
SELECT 'No stale aggregator demo requests were seeded.' AS setup_note;
