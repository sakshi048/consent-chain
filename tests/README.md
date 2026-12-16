# Four-role API integration test

Use Node 22 with two **disposable** Spring Boot services on loopback and separate empty databases. The test creates users, institution logins, links and requests. It never resets a database. Use a fresh fixture on every run.

1. Start the services with the same institution signing secret, internal service token and matching AA/FIP keys. Use the default HDFC provider and BAJAJ lender. Disable blockchain for this scenario.
2. Bootstrap a test administrator. Create one fictional bank customer with a netbanking login, a unique test PAN and one HDFC account. Use a dedicated test password for the administrator and bank login. The aggregator should have no existing AA user with this PAN.
3. Supply the following process environment variables. Never commit their values.

| Variable | Meaning |
| --- | --- |
| AA_TEST_URL | Aggregator origin, e.g. http://127.0.0.1:18082 |
| BANK_TEST_URL | Bank origin, e.g. http://127.0.0.1:18081 |
| BANK_SERVICE_AUTH_TOKEN | Internal token configured on both services |
| TEST_ADMIN | Bootstrap username |
| TEST_BANK_USER | Fictional netbanking username |
| TEST_PAN | Fictional PAN matching the bank fixture |
| TEST_PASSWORD | Dedicated disposable password, minimum eight characters |

Run from the repository root.

```powershell
node tests/role-journey.mjs --disposable
```

The checks cover role boundaries, hosted bank authorization, code replay, consent decisions, request idempotency, account-only sharing, delivery retention, blocked access, audit sequencing and administrator visibility. The test does not require an active Besu network.

## Development setup changes

Institution registration requires the internal service header. The PowerShell seeder reads BANK_SERVICE_AUTH_TOKEN from the current process and sends it only to the loopback bank registration endpoint. Customer registration remains public.

The aggregator adds an optional consent_id to audit_logs and extends audit action and request status enums. Verify existing schema compatibility before upgrading a populated database. Legacy events without a structured consent ID are excluded from timelines. No event times are inferred from free-text descriptions.

Use this scenario for the current API. The older run-scripts/e2e-test.ps1 expects legacy linking, synchronous approval and explicit consent creation.
