# ConsentChain architecture and demonstration

Use fictional identities and accounts only. This is an academic simulation. A single Spring service simulates the institutions, including both the data provider and the lender's result store.

## Trust boundaries

```mermaid
flowchart LR
  Customer[AA customer] --> UI[React portal]
  Bank[FIP reviewer] --> UI
  Lender[FIU analyst] --> UI
  Admin[Administrator] --> UI
  UI -->|AA API| AA[Aggregator 8082]
  UI -->|Institution login and hosted account choice| Partner[Bank service 8081]
  AA -->|Consent registration and scoped reads| Partner
  AA -->|FIU delivery and report lookup| Partner
  AA --> State[(AA database)]
  Partner --> Records[(Bank database)]
  State --> Worker[Audit outbox worker]
  Worker -. optional commitment .-> Registry[Besu QBFT registry]
```

The aggregator stores applications, requests, account links, consent decisions and operational history. Bank credentials are entered on the bank page. The callback exchanges a one-use code bound to the linking flow. The aggregator stores the linked account reference and sends the selected account number to the bank during registration. The bank resolves its own internal account ID after checking bank and owner. The FIU receives a scoped JSON snapshot through its simulated backend. The UI formats approved fields as read-only tables. Masking in the UI does not remove data from a delivered payload.

## One loan through four roles

```mermaid
sequenceDiagram
  participant C as Customer
  participant A as Aggregator
  participant L as Lender
  participant B as Bank
  participant O as Admin
  C->>B: Link a demo account through hosted authorization
  B-->>A: Exchange code for the selected link
  C->>A: Submit application with generated reference
  L->>A: Review and request historical data for that reference
  A-->>C: Show purpose, scopes and period
  alt Customer rejects
    C->>A: Reject request
    A-->>L: Rejected, no report
  else Customer approves one linked account
    C->>A: Approve for this account
    A->>B: Register terms and resolve bank account ID
    B-->>A: Acknowledge registration
    B->>A: Hold or verify account
    C->>A: Confirm delivery after verification
    A->>B: Fetch authorized scopes
    B-->>A: Check account, owner, bank, dates and scope
    A->>L: Deliver scoped snapshot
    L->>A: Read while consent remains active
    L->>A: Issue decision and loan terms
    A-->>C: Track offer, response and repayment schedule
    C->>A: Revoke
    A->>B: Synchronize revocation
    L->>A: Reopen report
    A-->>L: Deny access
    A-->>O: Record blocked read in audit history
  end
```

The statement dates describe past records. The consent deadline controls future access. Approval, registration, verification and release are separate actions. The FIU starts with an application from its queue. It cannot choose an applicant's bank. A delivered request retains its historical status when consent ends. Access checks use consent state and expiry. Revocation cannot recall a copy that has already left the platform.

## Reproducible local check

Use Windows PowerShell from the repository root with JDK 21, Maven, Python 3.11 or later, Node 22 and Microsoft Edge. Install the frontend dependencies with the lockfile. The first build can require dependency downloads. Close other test instances bound to 18081 and 18082. The test uses separate in-memory H2 databases, random secrets and a local proxy. It does not need MySQL, a blockchain key or a running development server.

```powershell
mvn.cmd -f bank-service/pom.xml test
if ($LASTEXITCODE) { throw "Bank tests failed" }
mvn.cmd -f aggregator-service/pom.xml test
if ($LASTEXITCODE) { throw "Aggregator tests failed" }
npm.cmd --prefix frontend ci
if ($LASTEXITCODE) { throw "Dependency installation failed" }
npm.cmd --prefix frontend run lint
if ($LASTEXITCODE) { throw "Frontend lint failed" }
npm.cmd --prefix frontend test
if ($LASTEXITCODE) { throw "Frontend tests failed" }
npm.cmd --prefix frontend run build
if ($LASTEXITCODE) { throw "Frontend build failed" }
$env:TEST_UI = "true"
python -B tests/disposable.py --disposable --offline
if ($LASTEXITCODE) { throw "Disposable journey failed" }
python -B tests/validate_final.py
```

The launcher reads the Maven Surefire classpaths from both services. The offline run replaces the latest JSON under `tests/validation/`. Archive those files before another measured run. Screenshots are local artifacts under `target/portal-checks/`. If a test fails, inspect its printed log folder under `aggregator-service/target/`. Keep these logs private. The validator checks that all three captures came from the same run, then regenerates [the measured report](../tests/validation/RESULTS.md). [Archived ledger evidence](../tests/results/RESULTS.md) remains separate.

### Fixture and expected results

| Synthetic customer | Accounts | Monthly rows per account | Total |
|---|---|---:|---:|
| Demo 1 | HDFC 4567 and 4568 | 3 | 42 |
| Demo 2 | ICICI 6644 | 3 | 21 |
| Demo 3 | SBI 8877 | 3 | 21 |

The launcher maps [CSV rows](../tests/fixtures/transactions-jun-dec-2026.csv) only to newly generated account numbers. June through December 2026 spans seven calendar months. The last booking is 14 December. Run this fixture on or after that date. Opening balances are illustrative. One owner completes the full loan flow. The additional bank profiles supply separate records, not three independent end-to-end journeys. The run includes a transactions-only report, rejection, revocation before release, revocation after delivery and another application under review. Its temporary passwords expire with the processes.

## Persistent demo

For a configured local MySQL workspace, keep the existing `.env` private and use `.\run-scripts\start-local.ps1`. The normal ports are 8081, 8082 and 5174. See [local demo identities](../run-scripts/TEST_ACCOUNTS.md). For a new disposable installation see [the Windows setup guide](../run-scripts/RUN_ORDER.md). The local setup requires a fresh instance. See the [hosting guide](../deploy/README.md) for the isolated Compose demo. Use the journey above for the current application-first scenario.

### Upgrade considerations

Both services must use matching builds. Back up existing databases before any persistent startup. Hibernate update is configured in the development profiles. Review these additive columns first if managing schema separately.

| Database table | Column | Meaning |
|---|---|---|
| Bank `consent_artefacts` | `approved_account_id BIGINT NULL` | Local bank account ID. Existing rows without a binding cannot release data. |
| Aggregator `consents` | `decision_version BIGINT NOT NULL DEFAULT 0` | Optimistic version for conflicting decisions and late acknowledgements. |

Never infer the missing account from a PAN, suffix or first matching account. Use a new application and approval for an unbound grant. Previously delivered reports remain subject to the existing read policy. The legacy owner endpoints under `/aa/data/` return 403. Delivery goes through the authenticated request execution endpoint. The H2 experiment does not validate an in-place MySQL upgrade.

See [the four-role review](four-role-gap-audit.md) for the limits of the evidence and remaining work.
