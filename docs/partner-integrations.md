# Partner integration contracts (demo)

Aggregator outbound integration code is isolated in `FiuClientService` (FIU requests/results), `FipClientService` (FIP consent registration/revocation), `FipDataService` (FIP data reads), and `PartnerEndpointResolver` (per-institution base URL selection). These are the adapter boundary; consent and request lifecycle services do not construct partner URLs.

## Authentication and transport

- Local demo: `X-Internal-Service-Token` is used for aggregator-to-bank FIU operations and bank authorization-code exchange; `X-AA-Token` is used for FIP data/consent endpoints.
- Keep secrets in process environment or a secret manager. Never expose them in Vite configuration or browser bundles.
- Current local HTTP URLs are for loopback development. Non-local deployments must use HTTPS or mTLS. Prefer distinct credentials per institution, least-privilege service identities, rotation, and secret-manager delivery.

## FIU connector

| Method and path | Request | Response/behavior | Idempotency |
|---|---|---|---|
| `POST /fiu/data-request` | `requestId`, `customerPan`, `purpose`, `dataScope`, `fromDate`, `toDate`, `fipId` | Creates request in `CONSENT_REQUIRED` state | Same ID and identical payload returns existing request; same ID with different payload is rejected |
| `POST /fiu/data-request/{requestId}/result` | `consentId`, `status`, `data` | Receives `FULFILLMENT_FAILED` or `DATA_RECEIVED` result | A delivered `DATA_RECEIVED` payload is immutable; exact duplicate is accepted, conflicting duplicate rejected |
| `GET /fiu/data-request/{requestId}` | none | Returns FIU request/result record | Read-only |

FIU calls require `X-Internal-Service-Token`. Configure routing with `FIU_CONNECTORS=BAJAJ=http://localhost:8081`; when no institution-specific mapping exists, `FIU_BASE_URL` is used.

## FIP connector

| Method and path | Request | Response/behavior |
|---|---|---|
| `POST /fip/consents` | `consentId`, `purpose`, `dataScope`, `validTill`, `customerPan`, `fromDate`, `toDate`, `fipId` | Registers an active consent policy; exact replay is idempotent |
| `PUT /fip/consents/{consentId}/revoke` | none | Revokes the local FIP policy |
| `POST /fip/data/account?accountNumber=...&consentId=...` | account ID and consent ID | Returns account data after policy checks |
| `POST /fip/data/transactions?accountNumber=...&consentId=...&fromDate=...&toDate=...` | account, consent and optional date range | Returns only transactions within the consent range |
| `POST /fip/data/loans?accountNumber=...&consentId=...` | account and consent IDs | Returns loan data if `LOANS` is authorized |

FIP calls require `X-AA-Token`. Before returning any financial data the mock bank checks active status, expiry, exact scope, account customer PAN, FIP/bank ownership, and (for transaction reads) the consent date range. The account number is never treated as proof of ownership by itself.

Configure per-provider URLs, for example `FIP_CONNECTORS=HDFC=http://localhost:8081,ICICI=http://localhost:8083`. Bank-service is the mock partner in this repository. A second demo FIP can run the same service/schema on another port with a separate database/config and seeded accounts; no consent lifecycle code needs to change. Each mock provider must use account bank names matching its configured institution ID.

## Resilience and operational behavior

`PARTNER_CONNECT_TIMEOUT_MS` (default 3000), `PARTNER_READ_TIMEOUT_MS` (default 10000), and `PARTNER_MAX_ATTEMPTS` (default 3) configure outbound HTTP. Transient connection and 5xx failures receive bounded retries with short backoff; 4xx responses are not retried. Request IDs and consent IDs make create/register/result operations idempotent. A failed fulfillment is recorded as `FULFILLMENT_FAILED`, with attempt count/time and a bounded last error. The AA user can retry; the FIU and admin workflow views show the exception.

This demo uses synchronous delivery and bounded HTTP retry. A production partner integration should move fulfillment into a durable queue/outbox, use signed callbacks or polling with cursor/checkpoint semantics, add partner circuit breakers, metrics/tracing, and define a retention policy for result payloads.
