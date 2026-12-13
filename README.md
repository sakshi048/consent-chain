# ConsentChain

ConsentChain is a local Account Aggregator demo for consent-driven financial data sharing. It has a React portal, a Spring Boot aggregator, a Spring Boot mock bank/FIU/FIP partner, MySQL persistence, and an optional Besu audit network. It is a learning/demo system, not a production AA implementation or compliance certification.

## End-to-end workflow

1. An FIU signs in and submits a request with a customer PAN, purpose, data scopes, date range, and target FIP.
2. The aggregator accepts requests only from configured verified demo institutions, finds the AA user by PAN, creates the request and pending consent, then relays the request to the FIU connector.
3. The AA user signs in, connects a bank through a bank-hosted authorization page, and selects an eligible account. Bank credentials are posted to bank-service; the AA page receives a short-lived authorization code and masked account result.
4. The AA user reviews and approves or rejects the request. Approval registers a consent policy at the selected FIP, including customer PAN, FIP, scopes, dates, and expiry. Revoke is relayed to that FIP.
5. For an active approved consent, the AA user selects a linked account and triggers fulfillment. Aggregator verifies request ownership and account linkage. The selected FIP checks consent status, expiry, customer PAN/account ownership, FIP ownership, exact data scope, and transaction period before returning data.
6. Aggregator sends the result to the FIU connector. The request records its status, attempt count, last attempt, and last exception. Failed deliveries can be retried with the same request ID; completed requests are idempotent. FIU/FIP portals show workflow status; admins see workflow operations and exception history.
7. If enabled and configured, consent lifecycle events enter the existing HMAC-protected outbox and are submitted to Besu. The contract stores commitments only; financial data remains in the application/database flow.

```mermaid
flowchart LR
  FIU[FIU portal] -->|request| AA[Aggregator API]
  AA --> DB[(MySQL request and consent state)]
  AA --> FIP[FIP connector / bank service]
  User[AA user portal] -->|approve, revoke, fulfill| AA
  User -->|bank-hosted authorization| BankAuth[Bank authorization page]
  BankAuth -->|one-time code| AA
  FIP -->|scope-checked data| AA
  AA -->|result callback| FIU
  AA -->|consent commitments| Besu[(Optional Besu audit network)]
```

## Repository layout

- `frontend/` — React and Vite portals for AA, FIU, FIP, and admin.
- `aggregator-service/` — authentication, request/consent workflow, ownership checks, partner routing, retries, outbox and audit verification.
- `bank-service/` — bank-hosted demo authorization, customer/account data, FIU result store, FIP consent policy checks.
- `blockchain/` — Solidity audit contract, Hardhat tests, deployment script.
- `blockchain/besu/` — local four-validator Compose files. Network generation requires a valid Besu installation and generated network files.
- `run-scripts/` — DB setup, seed/test data, and local application start helper.
- `docs/api-contracts.md` — API overview; `docs/partner-integrations.md` — connector contract and configuration.

## Local setup (Windows PowerShell)

Prerequisites: JDK 21, Maven 3.9+, Node 22+, MySQL 8 on port 3306. Docker Desktop is needed only for Besu.

1. Copy `.env.example` to `.env`. Set a strong random `BANK_SERVICE_AUTH_TOKEN` and use the same value for both services. Set local database credentials and separate long random token-signing secrets. Do not paste secrets into source files, screenshots, or chat.
2. Start MySQL. For a **fresh demo database only**, initialize with:

   ```powershell
   .\run-scripts\setup-db.ps1 -MysqlPassword '<your-local-mysql-password>' -RepoRoot (Get-Location).Path
   ```

   This script drops/recreates the two demo databases. Do not run it against data you need to keep. It seeds bank customers/accounts; aggregator tables are created by Hibernate when the service starts.
3. Install frontend packages once: `npm ci` in `frontend/`.
4. Start the local application services with one command:

   ```powershell
   .\run-scripts\start-local.ps1
   ```

   It reads ignored local `.env`, checks MySQL, and starts bank-service (8081), aggregator-service (8082), and Vite (5174). Logs are written under `%TEMP%\consentchain-demo`. Stop the Java/Node processes using Task Manager or the PID shown by `Get-NetTCPConnection`/`Get-Process`.
5. Open `http://localhost:5174/login`. Demo test identities and bank customer data are documented in `run-scripts/TEST_ACCOUNTS.md`; those seeded passwords are demo-only.

If the bank-hosted callback uses another frontend origin, set `FRONTEND_BASE_URL` and the exact matching `BANK_AUTH_REDIRECT_URI` in `.env`, then restart both services.

### Optional Besu audit network

Besu is optional for request and consent flows. The network directory must contain `genesis.json`, validator keys, and static peer files before validators can start. From `blockchain/besu`, run the existing network startup workflow only when those files are available. After deploying the contract, configure `BLOCKCHAIN_ENABLED=true`, `BLOCKCHAIN_RPC_URL`, `BLOCKCHAIN_CHAIN_ID`, `BLOCKCHAIN_CONTRACT_ADDRESS`, `BLOCKCHAIN_PRIVATE_KEY`, and `BLOCKCHAIN_AUDIT_HMAC_SECRET` for aggregator-service. Never use a development private key or demo signing secret for real data.

## API map

| Flow | Endpoint | Caller |
|---|---|---|
| AA registration/login | `POST /aa/auth/register`, `POST /aa/auth/login` | Public session entry |
| FIU/FIP login | `POST /auth/login` | Institution portal |
| Start bank authorization | `POST /aa/accounts/authorization/start` | Authenticated AA USER |
| Bank-hosted credential entry/account choice | `GET /bank/authorization/start`, `POST /bank/authorization/verify`, `POST /bank/authorization/select` | Browser on bank-service origin |
| Exchange one-time bank code | `POST /bank/authorization/exchange` | Aggregator only, internal service token |
| Create FIU data request | `POST /aa/data-requests` | Authenticated FIU |
| Read request status/result | `GET /aa/data-requests`, `GET /aa/data-requests/{id}`, `GET /aa/data-requests/{id}/result` | Owning FIU/AA or assigned FIP as authorized |
| Consent lifecycle | `POST /aa/consents`, `PUT /aa/consents/{id}/approve|reject|revoke` | Authenticated AA USER |
| Fulfill approved request | `POST /aa/data-requests/{id}/execute?accountId=...` | Owning AA USER |
| FIP data release | `POST /fip/data/account`, `/transactions`, `/loans` | Aggregator partner credential |
| Admin workflow operations | `GET /aa/admin/workflows` | Authenticated ADMIN |
| Consent audit | `GET /aa/consents/{id}/blockchain-audit` | Authorized AA/FIU/FIP |

Partner paths use service credentials; browser requests go through Vite `/api/aa` and `/api/bank` proxies. The internal service token is not sent to the frontend.

## Institution onboarding and routing

The local demo allowlist is configured with `VERIFIED_FIU_IDS` and `VERIFIED_FIP_IDS`; `DEFAULT_FIP_ID` assigns legacy requests without an FIP to the local default. This is an operator-managed demo allowlist, not a licensing authority or automated regulatory verification. Each FIP can have a connector URL in `FIP_CONNECTORS`, for example `HDFC=http://localhost:8081,ICICI=http://localhost:8083`; FIUs use `FIU_CONNECTORS` similarly. Values are comma-separated `institutionId=baseUrl` entries. A connector implements the contracts documented in `docs/partner-integrations.md`.

## Tests and builds

```powershell
cd aggregator-service; mvn -B test
cd ..\bank-service; mvn -B test
cd ..\frontend; npm ci; npm run build
cd ..\blockchain; npm ci; npm test; npm run compile
```

GitHub Actions runs the two backend test suites, frontend production build, and Solidity tests/compile on pushes and pull requests.

## Demo limitations and manual operational steps

- Bank authorization sessions and one-time codes are in-memory, short-lived demo state. Restarting bank-service invalidates in-flight authorizations. A production connector needs durable authorization grants, PKCE/OAuth or equivalent, TLS/mTLS, key rotation, and rate limiting.
- Partner retry is bounded and uses stable IDs; operators still need to inspect exceptions and retry when a partner is available. This is not a durable message broker or full saga engine.
- Local FIP/FIU allowlists are configuration, not formal institution verification. Configure real verified institution identifiers and distinct secrets/credentials before deployment.
- Admin monitoring currently shows database request status, attempts, timestamps, and last exception. Health indicators are basic service connectivity, not full distributed tracing/alerting.
- Local startup expects MySQL to be installed/running and the demo databases initialized. It does not create/drop databases or start Docker/Besu.
- The demo stores delivered FIU data in the bank-service database for display; production retention, encryption-at-rest, data minimization, and deletion policies need a threat-modelled design.
