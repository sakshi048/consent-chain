
# ConsentChain 🔗

### A Consent-First Account Aggregator Ecosystem with a Privacy-Preserving Blockchain Audit Layer

ConsentChain is a financial data-sharing reference implementation inspired by India's Reserve Bank of India (RBI) Account Aggregator (AA) framework. It combines consent management, bank-side authorization, financial data routing, and a private blockchain-based audit trail.

The project demonstrates how customers can control access to their financial information while financial institutions coordinate data sharing through explicit, purpose-bound consent.

> **Project status:** Academic major-project reference implementation. Alignment with the RBI Account Aggregator framework does not, by itself, establish regulatory approval or certification. The system is intended for demonstration and development, not production financial transactions.

---

## Start here

- [Architecture, sequence diagram and reproducible demo](docs/architecture-and-demo.md)
- [Four-role audit and open issues](docs/four-role-gap-audit.md)
- [Measured HTTP and browser results](tests/validation/RESULTS.md)
- [Earlier Besu experiment](tests/results/RESULTS.md)

Start with the disposable H2 workflow for a repeatable demonstration. It generates synthetic identities and exercises the application, consent, delivery, revocation and loan lifecycle. The interactive MySQL setup is separate.

## 📌 Overview

Traditional financial data sharing often requires customers to download bank statements, upload documents, and repeatedly provide financial information to different institutions.

ConsentChain demonstrates an alternative approach.

A customer can authorize a financial institution to request specific financial information for a defined purpose. The Account Aggregator coordinates the request, while the bank independently validates consent before releasing data.

The system also records consent lifecycle events on a private Hyperledger Besu blockchain using cryptographic commitments. This provides an additional audit mechanism without intentionally placing raw customer or financial information on-chain.

### Project at a Glance

| Component | Description |
|---|---|
| Project name | ConsentChain |
| Domain | FinTech, data privacy, blockchain |
| Architecture | Java-based microservices |
| Backend | Java 21, Spring Boot 3.3.4 |
| Frontend | React 19, Vite, Tailwind CSS |
| Database | MySQL |
| Blockchain | Hyperledger Besu with QBFT consensus |
| Smart contracts | Solidity and Hardhat |
| Security | BCrypt, API-key authentication, HMAC-SHA256 |
| Primary objective | Consent-controlled financial data sharing and auditable consent events |

---

## 🚨 Problem Statement

Financial institutions maintain customer information in separate systems. Sharing this information securely and efficiently creates several challenges.

### 1. Data Silos and Manual Processes

Banks store financial records in their own systems. Customers may need to download statements and upload them manually whenever a lender requests income or transaction information.

This increases effort and delays financial services.

### 2. Privacy and Credential Risks

Some older data-collection approaches rely on screen scraping or requesting sensitive banking credentials.

Sharing netbanking passwords or OTPs with third-party applications can expose customers to unauthorized access and other security risks.

ConsentChain demonstrates a consent-oriented alternative rather than relying on shared banking credentials for financial data access.

### 3. Insufficiently Granular Consent

A financial institution may need only a limited subset of financial information for a particular task.

For example, a lender may need six months of transaction records to evaluate a loan application, rather than unrestricted access to all financial information.

ConsentChain models consent with fields such as purpose, data scope, validity period, and lifecycle status.

### 4. Difficulty Revoking Permission

Customers need a mechanism to withdraw permission for future data access.

ConsentChain includes a revocation workflow that updates the consent state and communicates the change to the bank so that subsequent requests can be denied.

Revocation does not automatically erase information that was lawfully obtained earlier. Retention and deletion obligations require separate handling.

### 5. Limited Independent Auditability

Conventional application logs are usually maintained by individual organizations. Disputes may arise over whether a consent was approved, rejected, or revoked at a particular time.

ConsentChain uses a private blockchain to provide an additional, independently queryable record of selected consent lifecycle events.

---

## 💡 Our Solution

ConsentChain combines four principal capabilities:

1. **Consent management:** Coordinates permission requests, approvals, rejections, and revocations.
2. **Independent bank-side authorization:** Checks consent before returning financial information.
3. **Financial data routing:** Coordinates requests between a Financial Information User and a Financial Information Provider.
4. **Blockchain-backed audit trail:** Records cryptographic commitments associated with consent events.

### High-Level Architecture

```text
                 CONSENTCHAIN ECOSYSTEM

+------------------+       +------------------------+
|                  |       |                        |
|  Customer / User |<----->|  Frontend Application  |
|                  |       |  React + Vite          |
+------------------+       +-----------+------------+
                                       |
                                       v
                           +------------------------+
                           |   Aggregator Service   |
                           |                        |
                           | Consent Management     |
                           | Data Request Routing   |
                           | Security and Outbox    |
                           +------+------------+----+
                                  |            |
                     REST API     |            | Audit events
                                  v            v
                       +----------------+  +-------------------+
                       | Bank Service   |  | Blockchain Audit  |
                       |                |  | Hyperledger Besu  |
                       | FIP / FIU      |  | QBFT Validators   |
                       | Simulation     |  | Smart Contract    |
                       +-------+--------+  +-------------------+
                               |
                               v
                       +----------------+
                       |     MySQL      |
                       | Accounts       |
                       | Transactions   |
                       | Consent Copies |
                       +----------------+
```

The diagram represents the main logical components. The exact runtime connections and enabled blockchain functionality depend on the application's configuration.

### Core Design Principles

- **Explicit consent:** Data requests are associated with consent records and their permitted scope.
- **Purpose limitation:** Consent includes the intended purpose of data sharing.
- **Time-bound access:** Validity periods determine when consent can be used.
- **Independent enforcement:** The bank maintains a local consent record and checks it before releasing data.
- **Data minimization:** Personal and financial information should not be included in blockchain transactions.
- **Auditable transitions:** Selected consent lifecycle events can be recorded on-chain.
- **Reliable event delivery:** A transactional outbox records audit events before asynchronous blockchain submission.

---

## 👥 Ecosystem Participants

| Participant | Full Name | Responsibility |
|---|---|---|
| Customer | Data Principal | Owns the financial information and approves or revokes consent. |
| FIP | Financial Information Provider | Holds financial information and validates authorization before releasing it. |
| FIU | Financial Information User | Requests permitted financial information for activities such as loan assessment. |
| AA | Account Aggregator | Coordinates consent and financial data requests. |
| Audit Layer | Private Blockchain | Records selected consent events and cryptographic commitments. |

### Example

Suppose a customer applies for a loan from a lending company.

- The lender acts as the FIU.
- The customer's bank acts as the FIP.
- ConsentChain acts as the AA in this demonstration.
- The customer reviews the request and decides whether to approve it.
- The blockchain stores the audit information associated with selected consent transitions.

The bank and lender are simulated within the project; the demonstration does not imply live integration with real financial institutions.

---

## 🏗️ System Architecture

ConsentChain consists of four major application modules.

| Module | Port | Responsibility |
|---|---:|---|
| Bank Service | 8081 | Simulates financial accounts, transactions, consent mirroring, and bank-side authorization. |
| Aggregator Service | 8082 | Manages users, linked accounts, consents, data requests, and audit event processing. |
| Blockchain RPC | 8545 | Provides access to the configured local Besu network. |
| Frontend | 5174 | Provides customer, administrative, bank and lender dashboards. |

### Request Flow

```text
React Frontend
      |
      v
Aggregator Service (:8082)
      |
      +------> MySQL: Aggregator Database
      |
      +------> Bank Service (:8081)
      |                |
      |                v
      |        MySQL: Bank Database
      |
      +------> Outbox Worker
                       |
                       v
                Besu Blockchain
                   (:8545)
                       |
                       v
              Consent Audit Contract
```

The frontend communicates with the backend services. The aggregator manages consent workflows and coordinates requests. The bank validates its local consent records before returning permitted data.

Blockchain submission is controlled by configuration and may be disabled during development.

---

## 💻 Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Backend | Java 21 | Application development |
| Backend framework | Spring Boot 3.3.4 | REST APIs and service components |
| Persistence | Spring Data JPA | Database access |
| Relational database | MySQL 8.0+ | Persistent application data |
| Frontend | React 19 | User interface |
| Build tool | Vite | Frontend development server and build |
| Styling | Tailwind CSS | Interface styling |
| Routing | React Router DOM | Frontend navigation |
| Smart contracts | Solidity ^0.8.24 | On-chain audit logic |
| Contract tooling | Hardhat 2.22 | Contract compilation and deployment |
| Blockchain | Hyperledger Besu 24.12.2 | Private Ethereum-compatible network |
| Consensus | QBFT | Permissioned validator consensus |
| Password hashing | BCrypt | Password hash storage |
| Audit commitments | HMAC-SHA256 | Keyed cryptographic commitments |
| Backend communication | HTTP REST APIs | Service-to-service communication |
| Event reliability | Transactional outbox | Reliable asynchronous audit processing |

Versions listed above describe the intended project stack. Confirm installed versions from the project's actual configuration files before preparing a release.

---

## 🛠️ Project Modules

### 1. Aggregator Service

**Location:** `aggregator-service/`

**Technology:** Java 21, Spring Boot, Spring Data JPA, MySQL.

The aggregator is the central orchestration component.

Its responsibilities include:

- User registration and account linking.
- Bank account discovery using the configured customer identification flow.
- Creation and management of consent artefacts.
- Processing FIU data requests.
- Coordination with the bank service.
- Recording consent lifecycle events in a transactional outbox.
- Submitting audit events to the blockchain.
- Retrying failed audit submissions.
- Protecting service endpoints through authentication and authorization.

#### Consent Management

The aggregator manages consent states such as:

- `PENDING`
- `ACTIVE`
- `REJECTED`
- `REVOKED`
- `EXPIRED`

The exact permitted state transitions depend on the implemented business rules.

#### Transactional Outbox

The outbox pattern helps prevent audit events from being lost between a database update and a blockchain submission.

```text
Consent State Changes
         |
         v
Save Database Transaction
         |
         v
Write Outbox Event
         |
         v
Background Worker
         |
         v
Submit to Besu
      /     \
   Success  Failure
      |        |
      v        v
  SUBMITTED  Retry / FAILED
```

The outbox provides a durable record of work that needs to be submitted. It does not, on its own, guarantee successful delivery or eliminate every possible duplicate.

### 2. Bank Service

**Location:** `bank-service/`

**Technology:** Java 21, Spring Boot, Spring Data JPA, MySQL.

The bank service simulates a Financial Information Provider and includes data used by the lending demonstration.

Its responsibilities include:

- Managing customer profiles and bank accounts.
- Maintaining account balances and transaction records.
- Maintaining loan history.
- Receiving consent artefacts from the aggregator.
- Maintaining local copies of consent records.
- Validating consent before returning financial information.
- Providing bank-side data access APIs.

Important endpoints described by the project include:

- `/bank/health-check`
- `/bank/register-consent`
- `/bank/fetch-data`
- `/bank/fetch-statement`
- `/bank/loan-history/{accountNumber}`

Confirm the exact HTTP methods, query parameters, request bodies, and authentication requirements in the controller implementations or `docs/api-contracts.md`.

#### Independent Consent Validation

Before returning data, the bank uses its consent validation logic, including `isConsentUsable()` as described in the implementation.

Conceptually, it checks:

1. Does the consent record exist?
2. Is the consent active?
3. Has it expired?
4. Is the requested operation within the permitted scope?
5. Is the requesting service authorized?

The exact checks performed by the current implementation should be verified in the code.

The key design principle is that the aggregator's approval alone should not bypass the bank's authorization checks.

### 3. Blockchain Audit Layer

**Location:** `blockchain/`

**Technology:** Solidity, Hardhat, Hyperledger Besu, QBFT.

This module provides the blockchain-backed audit mechanism.

It includes:

- Besu network configuration.
- QBFT validator setup.
- The `ConsentAuditRegistry.sol` smart contract.
- Contract deployment scripts.
- Audit record submission and verification support.

The smart contract records consent event information and cryptographic commitments rather than raw customer financial information.

### 4. Frontend Application

**Location:** `frontend/`

**Technology:** React 19, Vite, Tailwind CSS, React Router DOM.

The frontend provides separate views for different roles.

#### Admin Dashboard — `/admin`

Designed to display:

- Total registered users.
- Active consents.
- Registered FIUs.
- Revocation statistics.
- Consent activity trends.
- Blockchain audit records.

#### Customer portal — `/aa/dashboard`

Link accounts, submit loan applications, review consent terms and select one account. Confirm release after bank verification. Track offers, repayment schedules and revocations.

#### FIP Dashboard — `/fip/dashboard`

Inspect requests routed to the signed-in bank, hold or verify the selected account and follow the delivery history.

#### FIU Dashboard — `/fiu/dashboard`

Review incoming applications, request financial information and read authorized reports. Record loan decisions, pricing, EMI and sanction terms. Delivery history remains visible after revocation while report reads are blocked.

#### Authentication — `/login` and `/signup`

Provides the application's onboarding and login interfaces.

The actual availability of individual statistics, actions, and role restrictions depends on the implemented frontend and backend APIs.

---

## 🔄 End-to-End Workflow

1. The customer links a bank account through bank-hosted authorization, then creates and submits a loan application. The system generates its reference.
2. The lender opens the application queue and begins review. A request specifies purpose, scopes and a historical date range. A retry on the same application resolves to the same request.
3. The customer rejects the invitation or approves one eligible linked account. The AA sends a registration operation to the bank. The bank verifies owner, bank and account and stores a local account binding.
4. The bank reviewer can hold or verify the request. Only the owner can confirm release after verification. The AA checks consent again after fetching the authorized scopes.
5. The FIU reads the delivered report while permission is active. A decision can request more information or produce an offer. The customer can track the sanction and simulated disbursement.
6. Revocation blocks further report access and queues bank synchronization. A denied read creates an audit entry. Expiry is checked at access time as well as by a scheduled worker.
7. With blockchain enabled, a separate outbox worker submits lifecycle commitments. A successful API response alone does not establish a confirmed ledger transaction.

[See the service diagram, role sequence and upgrade notes](docs/architecture-and-demo.md).

---

## 🔁 Consent Lifecycle

The consent lifecycle represents the different stages of a data-sharing permission.

| State | Meaning |
|---|---|
| `PENDING` | Consent is awaiting a decision or activation. |
| `ACTIVE` | Consent is currently approved, subject to its scope and validity. |
| `REJECTED` | The request was not approved. |
| `REVOKED` | The permission was withdrawn. |
| `EXPIRED` | The consent's validity period has ended. |

A simplified lifecycle is:

```text
                +----------+
                | PENDING  |
                +----+-----+
                     |
             +-------+-------+
             |               |
             v               v
        +---------+     +----------+
        | ACTIVE  |     | REJECTED |
        +----+----+     +----------+
             |
        +----+---------+
        |              |
        v              v
   +---------+    +---------+
   | REVOKED |    | EXPIRED |
   +---------+    +---------+
```

This is a conceptual diagram, not a complete state-transition specification. For example, the exact treatment of an expired consent, a pending request, or repeated revocation must follow the implemented transition rules.

---

## 🛡️ Security and Privacy Design

ConsentChain uses multiple security mechanisms to demonstrate defense in depth.

### 1. Data Minimization on the Blockchain

Raw customer names, PAN values, account numbers, transaction descriptions, and account balances should not be written to the blockchain.

Instead, the audit layer records opaque references and cryptographic commitments.

This reduces exposure of personal information, but does not automatically establish compliance with every applicable privacy law.

### 2. HMAC-SHA256 Commitments

HMAC-SHA256 is a keyed cryptographic construction.

Conceptually, the application may calculate:

```text
consentReference =
    HMAC-SHA256(secretKey, consentId)

commitmentHash =
    HMAC-SHA256(
        secretKey,
        canonicalConsentData
    )
```

The canonical consent data may represent fields such as the consent identifier, status, validity period, and permitted scopes.

The exact input format must be consistent between record creation and verification.

**Why use HMAC?**

- It produces a fixed-size cryptographic output.
- It requires a secret key.
- It helps protect underlying identifiers from straightforward disclosure.
- It can support integrity verification when the expected commitment can be independently recomputed.

HMAC is not encryption and is not a zero-knowledge proof. Its security depends on key protection, canonical input construction, and correct verification.

### 3. Bank-Side Authorization

The bank keeps its own consent records.

Before returning financial information, it validates the applicable consent rather than relying exclusively on a request from the aggregator.

This creates an additional authorization boundary.

### 4. Password Hashing

BCrypt is used to hash passwords before storage.

Passwords should not be stored in plaintext. Production systems also require suitable password policies, account protections, secure session management, and other controls.

### 5. Service-to-Service Authentication

The project uses an API-key header such as:

```http
X-AA-Token: <configured-secret>
```

The exact header and configuration must match the implemented services.

Secrets must be stored securely, rotated when necessary, and excluded from source control and logs.

### 6. Audit Verification

The audit verification process can compare a locally recomputed commitment with the corresponding on-chain commitment.

A matching commitment supports the conclusion that the compared value matches the recorded commitment under the assumed key and hashing process.

It does not independently prove that every underlying database field, business action, or real-world event was truthful.

### 7. Encoding Versus Encryption

If a financial payload is only Base64-encoded, Base64 provides no confidentiality.

It is a representation format, not an encryption algorithm.

Confidentiality requires appropriate encryption and secure key management, alongside transport security such as HTTPS/TLS.

The current implementation should be inspected before claiming that returned payloads are encrypted.

### Security Summary

| Security mechanism | Intended benefit | Important limitation |
|---|---|---|
| HMAC-SHA256 | Keyed commitments for audit verification | Depends on secret-key security and consistent input encoding |
| Private blockchain | Shared, tamper-evident audit history | Depends on validator security and network configuration |
| Bank-side consent checks | Independent authorization before data release | Must validate all relevant consent constraints |
| BCrypt | Safer password storage | Does not replace authentication and account security |
| API-key authentication | Authenticates configured service calls | Requires secure storage, rotation, and access control |
| Data minimization | Reduces personal data exposure on-chain | Does not by itself guarantee legal compliance |
| Base64 encoding | Represents data as text | Does not provide encryption or confidentiality |

---

## ⛓️ Blockchain Audit Layer

ConsentChain uses Hyperledger Besu, an Ethereum-compatible blockchain client, with a private QBFT-based network.

### What Is QBFT?

QBFT stands for Quorum Byzantine Fault Tolerance.

It is a consensus protocol designed for permissioned networks in which authorized validators participate in agreeing on blocks.

The project configuration describes a network with four validators.

The security properties of that network depend on correct validator configuration, node availability, key protection, and the assumptions of the consensus protocol.

### Smart Contract: `ConsentAuditRegistry.sol`

The smart contract records consent-related audit events.

The documented event codes are:

| Event | Code | Meaning |
|---|---:|---|
| `CREATED` | 0 | Consent record created |
| `APPROVED` | 1 | Consent approved |
| `REJECTED` | 2 | Consent rejected |
| `REVOKED` | 3 | Consent revoked |

The documented audit tuple is conceptually:

```text
(eventType, consentReference, commitmentHash, recordedAt)
```

The contract also uses writer authorization so that only an authorized account can submit records, and it rejects duplicate event keys according to its idempotency rules.

The exact storage layout, access-control implementation, and duplicate-event logic should be confirmed in `ConsentAuditRegistry.sol`.

### What Is Stored On-Chain?

The intended audit record contains:

- A consent event type.
- An opaque consent reference.
- A cryptographic commitment.
- A blockchain recording timestamp.

The blockchain should not contain raw financial records or personal identifiers.

### What Is Not Stored On-Chain?

The intended design keeps the following off-chain:

- Customer names.
- PAN values.
- Bank account numbers.
- Transaction histories.
- Account balances.
- Raw loan records.

A commitment does not make an on-chain record completely anonymous in every context. Metadata, repeated references, key compromise, and correlation with external information may still create privacy risks.

### Transactional Outbox and Blockchain Reliability

The aggregator first records an audit event in its database. A worker subsequently submits it to the blockchain.

This separates the application's database transaction from blockchain availability.

The outbox can support retries and recovery, while the smart contract's duplicate-event protection helps prevent duplicate logical records.

The final outcome still depends on transaction submission, confirmation handling, retry logic, and error recovery.

---

## 🗄️ Database Design

ConsentChain uses separate MySQL databases for the bank and aggregator services.

### 1. Bank Database: `bank_service_db`

| Table | Purpose |
|---|---|
| `customers` | Customer profiles and identification information |
| `accounts` | Bank accounts, account types, and balances |
| `transactions` | Credit and debit records |
| `loan_history` | Loan records and their statuses |
| `consent_artefacts` | Local consent records used for bank-side validation |

The exact column definitions and relationships are documented in the database schema scripts.

### 2. Aggregator Database: `aggregator_service_db`

| Table | Purpose |
|---|---|
| `users` | Registered ConsentChain users |
| `linked_bank_accounts` | Customer-linked bank account references |
| `consent_artefacts` | Consent details, scopes, purposes, and validity |
| `data_requests` | Financial information requests and execution states |
| `blockchain_audit_events` | Outbox records and blockchain submission status |

The outbox table tracks events using statuses such as `PENDING`, `SUBMITTED`, and `FAILED`, as described by the project.

### Database Setup Files

Use the guarded local reset script instead of manually running the legacy aggregator SQL files:

```text
run-scripts/setup-db.ps1
```

It recreates only the local `bank_service_db` and `aggregator_service_db`, loads three fictional bank customers, four accounts, 39 recent transactions, and three loan records. It asks for `RESET LOCAL DEMO` before dropping either database. Current aggregator tables are created by JPA when the service starts; `aggregator_table_scheme.sql` is a legacy schema snapshot, and `aggregator_data_seed.sql` intentionally inserts no stale sample consent/request.

---

## 👤 Demo Personas

The project describes three sample customer profiles for demonstrating different financial scenarios.

### 1. Ramlal Patil — Agricultural Income

- Has simulated accounts with HDFC and SBI.
- Receives income from crop sales.
- Has tractor loan instalments and agricultural purchases.
- Demonstrates how financial transactions can support a loan assessment.

### 2. Anita Sharma — Salaried Professional

- Receives regular salary credits.
- Has recurring rent and utility payments.
- Demonstrates a relatively predictable income pattern.

### 3. Vikram Deshmukh — Irregular Income

- Has freelance income.
- Has partial credit card repayments.
- Has a defaulted loan in the sample data.
- Demonstrates how inconsistent cash flow and credit history can affect a financial assessment.

These are fictional demonstration personas. Their records should not be treated as real customer information or as a substitute for a regulated credit assessment.

---

## 🚀 Prerequisites

Before running ConsentChain locally, install the required tools.

- Java 21 JDK.
- MySQL 8.0 or a compatible supported version.
- Node.js and npm.
- Git.
- PowerShell on Windows.
- Docker and Docker Compose, if using the supplied Besu network setup.
- Network access for dependency installation.

The blockchain is optional for the basic application demonstration if the relevant integration is disabled.

---

## ⚙️ Installation and Setup

Use the [disposable validation guide](docs/architecture-and-demo.md) to run all four roles without installing MySQL or starting a ledger. To run the interactive application on Windows, open PowerShell in the repository root. Set up an isolated local MySQL instance using the [local setup guide](run-scripts/RUN_ORDER.md) and configure a private `.env` from `.env.example`. Preserve existing credentials. The database reset script permanently replaces demo data and is unnecessary for an existing database.

Review [schema changes and legacy grant handling](docs/architecture-and-demo.md#upgrade-considerations) before starting updated services. With the databases configured, use the following commands.

```powershell
npm.cmd --prefix frontend ci
.\run-scripts\start-local.ps1
```

For a new installation only, run `.\run-scripts\seed-users.ps1` after the services are ready. See [demo identities](run-scripts/TEST_ACCOUNTS.md). Start the loan in the customer portal. The FIU needs a submitted application before it can request data.

| Local portal | URL |
|---|---|
| Sign in | http://localhost:5174/login |
| Customer | http://localhost:5174/aa/dashboard |
| Lender | http://localhost:5174/fiu/applications |
| Bank | http://localhost:5174/fip/dashboard |
| Administration | http://localhost:5174/admin |

---

## ⛓️ Optional: Start the Besu Blockchain

For a live ledger demonstration, follow the [Besu setup guide](docs/blockchain-setup.md). Start each PowerShell terminal at the repository root.

### Step 1: Start the Network

Open PowerShell:

```powershell
Set-Location .\blockchain\besu

.\start-besu.ps1
```

Ensure Docker is available and the supplied network configuration starts successfully.

The documented local RPC endpoint is:

```text
http://localhost:8545
```

### Step 2: Configure Contract Deployment

Open another PowerShell terminal:

```powershell
Set-Location .\blockchain

$env:BLOCKCHAIN_RPC_URL = "http://localhost:8545"
$env:BLOCKCHAIN_CHAIN_ID = "1337"
```

Set the deployer private key using a key generated specifically for the local test network.

Then deploy the contract:

```powershell
npm install
npm run deploy:besu
```

The exact deployment script and required environment variables are defined by the project's Hardhat configuration.

After successful deployment, record the contract address printed by the script.

**Important:** A publicly known Hardhat development private key may appear in local examples. Never use that key or any other publicly known test key on a real network or with valuable assets.

### Step 3: Enable Blockchain Integration

In the aggregator terminal, configure the contract integration:

```powershell
$env:BLOCKCHAIN_ENABLED = "true"
$env:BLOCKCHAIN_CONTRACT_ADDRESS = "<deployed-contract-address>"
$env:BLOCKCHAIN_AUDIT_HMAC_SECRET = "<secure-local-secret>"
```

Use the exact HMAC secret requirements and other environment variable names expected by your source code.

Restart the aggregator after setting the environment variables.

### Step 4: Verify the Integration

Perform a consent lifecycle action and inspect:

1. The local outbox event.
2. The worker's submission logs.
3. The transaction receipt.
4. The contract's stored audit record.
5. The application's audit verification response.

A successful application-level request does not necessarily mean a blockchain transaction was confirmed. Verify the actual transaction outcome.

---

## 🧪 Testing and Demonstration

Follow [the Windows reproduction steps](docs/architecture-and-demo.md#reproducible-local-check). Run both Maven test suites before the launcher so it can resolve the compiled classes and H2 driver. Build the frontend before running Edge. Use `python -B tests/validate_final.py` to check saved evidence without starting services.

| Evidence | What it covers |
|---|---|
| [API journey](tests/validation/journey.json) | Application ownership, consent, bank hold and release, report scope, decisions, simulated disbursement, revocation and audit |
| [Browser checks](tests/validation/browser.json) | Four roles, desktop and narrow layouts, login, notification panel and role-specific views |
| [Local benchmark](tests/validation/RESULTS.md) | Login and authenticated read samples, median and p95 by concurrency |
| [Archived ledger results](tests/results/RESULTS.md) | Separate four-validator experiment with original and modified comparisons |

See [the gap audit](docs/four-role-gap-audit.md) for limitations. Legacy direct-request PowerShell examples predate the application queue.

---

## 📂 Project Directory Structure

The main repository is organized as follows:

```text
consent-chain/
│
├── README.md
│
├── aggregator-service/
│   ├── src/main/java/
│   │   └── .../
│   │       ├── controller/
│   │       ├── model/
│   │       ├── repository/
│   │       ├── security/
│   │       └── service/
│   └── pom.xml
│
├── bank-service/
│   ├── src/main/java/
│   │   └── .../
│   │       ├── controller/
│   │       ├── model/
│   │       ├── repository/
│   │       └── service/
│   └── pom.xml
│
├── blockchain/
│   ├── besu/
│   │   ├── docker-compose.yml
│   │   └── start-besu.ps1
│   ├── contracts/
│   │   └── ConsentAuditRegistry.sol
│   ├── scripts/
│   ├── hardhat.config.js
│   └── package.json
│
├── docs/
│   ├── databaseScripts/
│   │   ├── bank_service_table_scheme.sql
│   │   ├── bank_data_seed.sql
│   │   ├── aggregator_table_scheme.sql
│   │   └── aggregator_data_seed.sql
│   ├── api-contracts.md
│   └── blockchain-setup.md
│
└── frontend/
    ├── src/
    │   ├── pages/
    │   └── services/
    ├── vite.config.js
    └── package.json
```

This is a representative structure based on the documented modules. Verify the exact filenames and folders against the repository before treating it as a complete file listing.

---

## ⚠️ Limitations and Future Enhancements

ConsentChain is a reference implementation and has several areas that can be developed further.

### 1. Production-Grade Identity and Consent Signing

Introduce robust identity verification and verifiable consent signatures if they are not already implemented.

### 2. Stronger Financial Data Encryption

Use well-reviewed encryption mechanisms, secure key management, and TLS rather than relying on encoding or API-key protection alone.

### 3. Regulatory Integration

Evaluate the applicable RBI Account Aggregator requirements, consent artefact specifications, security controls, and integration protocols before claiming production compliance.

### 4. Stronger Authorization Policies

Validate consent purpose, data scope, requested date range, expiry, revocation, customer association, and requesting institution at every relevant access point.

### 5. Audit Key Management

Implement secure secret storage, rotation, access controls, and recovery procedures for HMAC keys and blockchain signing keys.

### 6. Monitoring and Operational Reliability

Improve metrics, structured logs, retry policies, duplicate-event handling, alerting, and recovery procedures for the outbox worker.

### 7. Privacy and Data Retention

Define retention and deletion policies for off-chain records, including financial data previously delivered to an FIU. Blockchain immutability makes it particularly important to minimize what is recorded on-chain.

### 8. Automated Testing

Extend the current H2 tests with concurrent MySQL sessions, delayed partner acknowledgements and validator recovery scenarios.

---

## 🎓 Academic Significance

ConsentChain demonstrates the integration of several important computer science and financial technology concepts:

- **Microservices architecture:** Separates aggregation and banking responsibilities.
- **REST API development:** Enables communication between application components.
- **Relational database design:** Maintains customer, account, consent, and transaction records.
- **Authentication and authorization:** Protects access to services and financial data.
- **Cryptographic commitments:** Support integrity checks for selected audit information.
- **Blockchain and smart contracts:** Provide a shared audit history for consent events.
- **Transactional outbox pattern:** Helps coordinate database changes with asynchronous blockchain submissions.
- **Privacy-oriented system design:** Keeps raw financial information separate from the blockchain audit layer.

The project illustrates how consent management, independent authorization, and blockchain-based auditing can be combined in a financial data-sharing workflow.

It is an academic demonstration of these concepts, not proof of regulatory certification, complete legal compliance, or production-grade security.

---

## 📚 References

- [Reserve Bank of India](https://www.rbi.org.in/) — Regulatory information and applicable Account Aggregator requirements.
- [Sahamati](https://sahamati.org.in/) — India's Account Aggregator ecosystem and implementation resources.
- [Hyperledger Besu Documentation](https://besu.hyperledger.org/) — Besu configuration and network documentation.
- [Solidity Documentation](https://docs.soliditylang.org/) — Smart contract development.
- [Hardhat Documentation](https://hardhat.org/docs) — Contract compilation, testing, and deployment.
- [Spring Boot Documentation](https://docs.spring.io/spring-boot/index.html) — Backend framework reference.
- [React Documentation](https://react.dev/) — Frontend development reference.

---

**ConsentChain — Consent first. Data by permission. Audits by design.**
