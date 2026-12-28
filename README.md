<h1 align="center">
  <a name="consentchain"></a>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/consentchain-dark.svg">
    <img src="docs/consentchain-light.svg" width="300" alt="ConsentChain">
  </picture>
</h1>
<h3 align="center">Consent-based financial data sharing for loan applications</h3>

ConsentChain is an academic simulation of India’s Account Aggregator model. Customers choose a bank account, approve specific records and decide when to release them. The lender must still have permission each time it opens the report.

**Three fictional borrowers · Four portals · Nine verified consent events**

[See the local test results](docs/demo-results.md) · [Explore the architecture](#system-architecture) · [Run locally](#getting-started)

[![Ramlal’s dashboard with two linked accounts, one rejected consent and a simulated disbursement](docs/screenshots/ramlal-home.png)](docs/screenshots/ramlal-home.png)

<p align="center"><a href="#experience-consentchain">Product tour</a> · <a href="#consent-lifecycle">Consent lifecycle</a> · <a href="#system-architecture">Architecture</a> · <a href="#getting-started">Run locally</a> · <a href="#testing">Evidence</a></p>

## The problem

A bank statement can stay in a lender’s inbox long after a loan review ends. What if a customer wants to share just one account for a specific purpose, then close access when the review is over?

ConsentChain checks permission when records leave the bank **and again when the lender opens the report**. A customer can withdraw access inside the platform. Any copy already taken outside it remains beyond that control.

## Meet the borrowers

| Ramlal Patil | Vikram Deshmukh | Anita Sharma |
| --- | --- | --- |
| **Agriculture** | **Grocery distribution** | **Corporate employment** |
| A farmer wants drip irrigation before the next crop cycle. He banks with HDFC and SBI. | A distributor wants to expand his delivery routes. His previous vehicle loan went into default. | A salaried employee is buying her first car. Her bank has no previous loans to report. |
| [Choosing one account ↓](#01--the-beginning) | [Withdrawing access ↓](#05--when-consent-ends) | [Reading an empty history ↓](#06--different-borrowers-different-histories) |

## Experience ConsentChain

**Three borrowers, three outcomes**

Select a screenshot to inspect the original. Follow Ramlal from application to simulated disbursement, then see what changes for Vikram and Anita.

### 01 · The Beginning

**What does a loan application give the lender?**

Ramlal applies to Bajaj for **₹1,80,000 over 24 months**. The system gives his application a reference. Bajaj can now ask for records for that case. His bank statements are still private.

<details>
<summary>Earlier application where Ramlal declined the data request</summary>

[![Ramlal's first application submitted to Bajaj](docs/screenshots/application-submitted.png)](docs/screenshots/application-submitted.png)

Ramlal declined the account-only request for this application. The walkthrough below follows his second application.

</details>

<details>
<summary>Bajaj's applications and data requests after the walkthrough</summary>

<table>
<tr><th width="47%">Lender · Applications</th><th></th><th width="47%">Lender · Data requests</th></tr>
<tr><td valign="top"><a href="docs/screenshots/bajaj-applications.png"><img width="100%" src="docs/screenshots/bajaj-applications.png" alt="Bajaj queue with four applications and their outcomes"></a></td><td align="center">→</td><td valign="top"><a href="docs/screenshots/bajaj-final.png"><img width="100%" src="docs/screenshots/bajaj-final.png" alt="Bajaj dashboard with three historical deliveries"></a></td></tr>
<tr><td>Each row tracks a loan application.</td><td></td><td>Each request tracks a separate data delivery.</td></tr>
</table>

*These screens show four applications across three borrowers. Follow the farm equipment request for Ramlal’s story.*

</details>

<details>
<summary>Ramlal’s linked accounts</summary>

[![HDFC and SBI accounts available to Ramlal](docs/screenshots/ramlal-accounts.png)](docs/screenshots/ramlal-accounts.png)

</details>

### 02 · Consent Before Access

Bajaj asks for account details, transactions and loan history to assess Ramlal's irrigation loan.

[![Bajaj request form showing all three categories and the period from 20 June to 20 December 2026](docs/screenshots/bajaj-request-form.png)](docs/screenshots/bajaj-request-form.png)

**Does Bajaj need both bank accounts?**

Ramlal checks the request and chooses **HDFC •4567**. His SBI account stays private. He can reject the request if its terms do not suit him.

| What Ramlal checks | Terms for this request |
| --- | --- |
| Recipient and purpose | Bajaj · Farm equipment and irrigation finance |
| Requested records | Account summary, transactions and loan history |
| Statement period | 20 June to 20 December 2026 |
| Access deadline | 30 days from request creation, unless revoked earlier |

**Bajaj requests → Ramlal chooses one account → HDFC checks the authorisation**

The statement dates describe the past. The deadline limits future access. Ramlal approves or rejects the proposed terms as a whole.

### 03 · Verification Before Delivery

**Does approval send the statement?**

No. Ramlal approves the request, then HDFC checks the account. Even after verification, only Ramlal can release the records to Bajaj.

<details>
<summary>HDFC inbox before the review</summary>

[![HDFC shows one irrigation finance request awaiting verification and zero deliveries](docs/screenshots/hdfc-inbox.png)](docs/screenshots/hdfc-inbox.png)

</details>

<table>
<tr><th width="47%">HDFC reviews the request</th><th></th><th width="47%">Ramlal decides when to share</th></tr>
<tr>
<td><a href="docs/screenshots/hdfc-review.png"><img width="100%" src="docs/screenshots/hdfc-review.png" alt="HDFC checks the approved categories and dates before choosing Verify account or Place on hold"></a></td>
<td align="center">→</td>
<td><a href="docs/screenshots/hdfc-verified.png"><img width="100%" src="docs/screenshots/hdfc-verified.png" alt="HDFC marks the account verified. Release is pending and delivery attempts remain at zero."></a></td>
</tr>
<tr><td>HDFC can verify the account or put the request on hold.</td><td></td><td>The account is verified. Delivery attempts still show <strong>0</strong>.</td></tr>
</table>

**Ramlal confirms delivery**

Only the approved HDFC account ending in **4567** is available. Ramlal can still revoke consent or choose **Send approved data** to share the authorised records with Bajaj.

[![Ramlal's confirmation screen before delivery with HDFC ending in 4567 selected and the options to send data or revoke consent](docs/screenshots/ramlal-confirm-delivery.png)](docs/screenshots/ramlal-confirm-delivery.png)

### 04 · From Data to Decision

**What did the lender actually receive?**

Bajaj received a read-only report for **HDFC ending in 4567**. It shows 17 transactions and a closed ₹2,50,000 tractor loan. Ramlal's SBI account stays private.

<table>
<tr><th width="47%">Bajaj receives the report</th><th></th><th width="47%">Bajaj reviews the records</th></tr>
<tr><td valign="top"><a href="docs/screenshots/bajaj-delivery.png"><img width="100%" src="docs/screenshots/bajaj-delivery.png" alt="Bajaj dashboard showing one delivered HDFC request and the earlier rejected request"></a></td><td align="center">→</td><td valign="top"><a href="docs/screenshots/ramlal-hdfc-report.png"><img width="100%" src="docs/screenshots/ramlal-hdfc-report.png" alt="Read-only HDFC report showing 17 transactions and a closed tractor loan"></a></td></tr>
<tr><td>The earlier rejected request remains in the history.</td><td></td><td>Five credits and twelve debits give a net cash flow of <strong>₹1,15,800</strong>.</td></tr>
</table>

The approved period starts on **20 June 2026**. A ₹38,000 credit dated 19 June falls outside that period, so it does not appear in the report.

**How does the report become an offer?**

Bajaj reviews the report and approves Ramlal's **₹1,80,000** business loan at a fixed annual rate of **10.50%** for **24 months**. The lender makes the decision. Ramlal can review the offer before accepting or declining it.

<details>
<summary>View the application after Bajaj confirms the report review</summary>

[![Ramlal's business loan with the report reviewed and the lender decision pending](docs/screenshots/bajaj-report-reviewed.png)](docs/screenshots/bajaj-report-reviewed.png)

</details>

<table>
<tr><th width="47%">Bajaj calculates the EMI</th><th></th><th width="47%">Ramlal receives the sanction letter</th></tr>
<tr><td valign="top"><a href="docs/screenshots/bajaj-emi-preview.png"><img width="100%" src="docs/screenshots/bajaj-emi-preview.png" alt="Bajaj previews the instalments and total interest before approval"></a></td><td align="center">→</td><td valign="top"><a href="docs/screenshots/ramlal-sanction-letter.png"><img width="100%" src="docs/screenshots/ramlal-sanction-letter.png" alt="Sanction letter SL-LA-196DD421F615484B for Ramlal Patil showing the same loan terms"></a></td></tr>
</table>

The first 23 instalments are **₹8,347.69** each. The final instalment is **₹8,347.64** after rounding. Total repayment is **₹2,00,344.51**, including **₹20,344.51** in interest.

**Ramlal accepts the offer**

Both applications are for the same amount. Ramlal declined the data request for `LA-7F5ADEAB29894A1E` and accepted Bajaj's offer for `LA-196DD421F615484B`.

[![Ramlal's application history shows Offer accepted for the newer application and Consent declined for the earlier one](docs/screenshots/ramlal-offer-accepted.png)](docs/screenshots/ramlal-offer-accepted.png)

**Projected repayments after simulated disbursement**

Bajaj simulates disbursement without transferring funds. The first table shows instalments 1 to 7 of the 24-month projection. From January to July 2027 the EMI stays at **₹8,347.69**. As the balance falls, the interest portion drops from ₹1,575.00 to ₹1,211.56, so more of each payment goes towards principal.

[![Projected repayments from 20 January to 20 July 2027 showing principal, interest, payment and remaining balance](docs/screenshots/ramlal-repayment-schedule.png)](docs/screenshots/ramlal-repayment-schedule.png)

The **20 December 2028** instalment clears the projected balance. Its **₹8,347.64** payment covers the remaining ₹8,275.23 of principal and ₹72.41 of interest, leaving **₹0.00**.

[![Final months of the projected schedule with a zero balance after instalment 24](docs/screenshots/ramlal-final-instalment.png)](docs/screenshots/ramlal-final-instalment.png)

### 05 · When Consent Ends

**Can Bajaj reopen a report after Vikram withdraws consent?**

Vikram requests **₹2,50,000 for 36 months** to expand his grocery distribution business. With his permission, Bajaj opens the ICICI report for the account ending in **6644**. It contains 18 transactions and a defaulted vehicle loan. Vikram then revokes consent. His loan history and his consent decision are separate facts.

<table>
<tr><th width="50%">Vikram can revoke after delivery</th><th width="50%">The customer portal records revocation</th></tr>
<tr><td valign="top"><a href="docs/screenshots/vikram-active.png"><img width="100%" src="docs/screenshots/vikram-active.png" alt="Vikram can revoke after delivery"></a></td><td valign="top"><a href="docs/screenshots/vikram-revoked.png"><img width="100%" src="docs/screenshots/vikram-revoked.png" alt="The customer portal records revocation"></a></td></tr>
</table>

The same request, `REQ-F82B52B8-8739-4C45-99E9-7346D223E0BC`, still shows **Data delivered** because delivery happened earlier. A new read returns **HTTP 403**. Bajaj needs fresh consent to see the records again.

<table>
<tr><th width="50%">Before revocation · ICICI report</th><th width="50%">After revocation · Report access blocked</th></tr>
<tr><td valign="top"><a href="docs/screenshots/vikram-report.png"><img width="100%" src="docs/screenshots/vikram-report.png" alt="Before revocation · ICICI report"></a></td><td valign="top"><a href="docs/screenshots/vikram-blocked.png"><img width="100%" src="docs/screenshots/vikram-blocked.png" alt="After revocation · Report access blocked"></a></td></tr>
</table>

<details>
<summary>View the bank verification and the two denied reads</summary>

<table>
<tr><th width="50%">ICICI confirms the account and delivery</th><th width="50%">Administrator filters the log by request</th></tr>
<tr><td valign="top"><a href="docs/screenshots/vikram-bank.png"><img width="100%" src="docs/screenshots/vikram-bank.png" alt="ICICI confirms the account and delivery"></a></td><td valign="top"><a href="docs/screenshots/vikram-denial-log.png"><img width="100%" src="docs/screenshots/vikram-denial-log.png" alt="Administrator filters the log by request"></a></td></tr>
</table>

</details>

### 06 · Different Borrowers. Different Histories.

**What does an empty loan section mean?**

Anita requests **₹4,20,000 for 48 months** for her first vehicle. She authorises account, transaction and loan data for HDFC ending in **4568**. The statement contains **18 transactions** and **no loan records**. The loan category was in scope and returned an empty list. That says nothing about accounts outside this request.

<table>
<tr><th width="50%">Anita selects HDFC ending in 4568</th><th width="50%">Bajaj sees the authorised statement</th></tr>
<tr><td valign="top"><a href="docs/screenshots/anita-choice.png"><img width="100%" src="docs/screenshots/anita-choice.png" alt="Anita selects HDFC ending in 4568"></a></td><td valign="top"><a href="docs/screenshots/anita-report.png"><img width="100%" src="docs/screenshots/anita-report.png" alt="Bajaj sees the authorised statement"></a></td></tr>
</table>

After reviewing the report, the demo lender offers **10.50%** fixed annual interest. Anita accepts. The simulation projects 47 payments of **₹10,753.42** and a final **₹10,753.38** on 20 December 2030. No funds move.

[![Bajaj dashboard showing Anita’s simulated disbursement and four consent requests](docs/screenshots/bajaj-final.png)](docs/screenshots/bajaj-final.png)

<details>
<summary>Inspect Anita’s bank confirmation, sanction letter and repayment projection</summary>

[![HDFC confirms delivery for Anita](docs/screenshots/anita-bank.png)](docs/screenshots/anita-bank.png)

<table>
<tr><th width="50%">Sanction letter and demo status</th><th width="50%">Projected monthly payments</th></tr>
<tr><td valign="top"><a href="docs/screenshots/anita-disbursed.png"><img width="100%" src="docs/screenshots/anita-disbursed.png" alt="Sanction letter and demo status"></a></td><td valign="top"><a href="docs/screenshots/anita-schedule.png"><img width="100%" src="docs/screenshots/anita-schedule.png" alt="Projected monthly payments"></a></td></tr>
</table>

</details>

### 07 · Trust, Backed by Evidence

**Why are there three deliveries but only two active consents?**

Ramlal and Anita still have active consents. Vikram revoked his after delivery. Ramlal’s earlier request was rejected before any delivery. The [admin dashboard](docs/screenshots/admin-overview.png) shows the totals.

<table>
<tr><th width="50%">Application log · delivery and blocked reads</th><th width="50%">Besu · creation, approval and revocation</th></tr>
<tr><td valign="top"><a href="docs/screenshots/vikram-denial-log.png"><img width="100%" src="docs/screenshots/vikram-denial-log.png" alt="Application log · delivery and blocked reads"></a></td><td valign="top"><a href="docs/screenshots/vikram-besu.png"><img width="100%" src="docs/screenshots/vikram-besu.png" alt="Besu · creation, approval and revocation"></a></td></tr>
</table>

The application log records attempts to open the report. Besu verifies the lifecycle of consent `CONSENT-72D09C5B`. All **nine events across four consents** matched the ledger when rechecked. The [test record](docs/demo-results.md) lists each event and the limits of this check.

<details>
<summary>View Ramlal’s delivery and consent records</summary>

<table>
<tr><th width="50%">Delivery log for the irrigation request</th><th width="50%">Four matching proofs across two consents</th></tr>
<tr><td valign="top"><a href="docs/screenshots/admin-delivery-log.png"><img width="100%" src="docs/screenshots/admin-delivery-log.png" alt="Delivery log for the irrigation request"></a></td><td valign="top"><a href="docs/screenshots/admin-besu-proof.png"><img width="100%" src="docs/screenshots/admin-besu-proof.png" alt="Four matching proofs across two consents"></a></td></tr>
</table>

</details>

## Consent lifecycle

Revocation can happen before delivery or while a delivered report is still accessible. It does not depend on a loan decision. The aggregator can stop new reads while it waits for the bank to acknowledge revocation.

```mermaid
flowchart TD
    A[Customer submits application] --> B[Lender requests records for a purpose]
    B --> C{Customer decision}
    C -->|Reject| D[No report]
    C -->|Approve one account| E[Bank registers consent]
    E --> F{Bank review}
    F -->|Hold| H[Release on hold]
    F -->|Verify| G[Customer confirms release]
    G --> I[Bank returns permitted records]
    I --> J[Aggregator rechecks consent]
    J -->|Active| K[Deliver report]
    K --> L{Permission on each read}
    L -->|Active| M[Lender reviews and decides]
    L -->|Ended| N[Block read and log attempt]
    E -. Revoke or expire .-> X[Stop future access]
    K -. Revoke or expire .-> X
    X --> Y[No further release or read]
    B -. Creation .-> O[Optional consent audit]
    C -. Rejection .-> O
    E -. Approval .-> O
    X -. Revocation only .-> O
    classDef customer fill:#0D514F,color:#FFFFFF,stroke:#0D514F
    classDef bank fill:#152E45,color:#FFFFFF,stroke:#152E45
    classDef audit fill:#FBF5EC,color:#703C22,stroke:#AE7652
    class A,C,G customer
    class E,F,I bank
    class O,N,Y audit
```

## Platform capabilities

| Portal | Who uses it | Actions |
| --- | --- | --- |
| Customer | Account holder | Link accounts through the bank, submit applications, select an account, confirm delivery, track consent and withdraw access. |
| FIP | Financial Information Provider · bank | Register consent, verify account ownership, hold or verify a request and return permitted categories. |
| FIU | Financial Information User · lender | Request records against a submitted application, review a report and record a decision, interest rate and terms. |
| Admin | Platform operator | Review audit events, investigate blocked reads, monitor integrations and retry failed partner operations. |

## System architecture

The Account Aggregator (AA) coordinates the workflow. The bank makes its own authorisation checks. In this implementation, **two Spring Boot services** support the four portals. One service simulates both the bank and the lender’s report store.

```mermaid
flowchart LR
    UI[React portals] -->|Applications and consent| AA[Aggregator service]
    UI -->|Bank sign-in and account choice| BS[Bank service]
    AA -->|Consent registration and scoped reads| BS
    AA -->|Report delivery and lookup| BS
    AA --> AD[(AA database)]
    BS --> BD[(Bank database)]
    AD -. Pending events .-> W[Audit worker]
    W -. Commitments .-> Q[Besu QBFT]
    classDef app fill:#102D44,color:#FFFFFF,stroke:#102D44
    classDef store fill:#E5F4F0,color:#103D3C,stroke:#24776D
    classDef audit fill:#FBF5EC,color:#703C22,stroke:#AE7652
    class AA,BS app
    class AD,BD store
    class W,Q audit
```

<details>
<summary><strong>Follow a request across both services</strong></summary>

The customer enters bank credentials on the bank page. A one-use code bound to the linking session lets the AA obtain a reference for the selected account. The lender starts from a submitted application. Knowing a PAN alone is insufficient.

```mermaid
sequenceDiagram
    participant C as Customer
    participant A as Aggregator
    participant B as Bank
    participant L as Lender
    L->>A: Request categories and historical dates for an application
    C->>A: Approve one linked account
    A->>B: Register purpose, account, scopes and validity
    B-->>A: Acknowledge registration
    B->>A: Verify account
    C->>A: Confirm release
    A->>B: Fetch authorised categories
    B-->>A: Return records for selected account
    A->>A: Check consent again
    A->>L: Deliver JSON snapshot
    C->>A: Revoke
    A->>B: Synchronise revocation
    L->>A: Reopen delivered report
    A-->>L: HTTP 403 and audit event
```

The FIU portal presents the JSON snapshot as read-only tables. UI masking limits what appears on screen. The server is responsible for limiting the data returned.

[Service boundaries](docs/architecture-and-demo.md) · [API contracts](docs/api-contracts.md)

</details>

## Blockchain integration

Financial statements stay in the application databases. With blockchain auditing enabled, the aggregator creates a keyed commitment for each **created, approved, rejected or revoked** consent event. A worker submits the commitment to a Solidity registry on a private Hyperledger Besu network.

<details>
<summary><strong>What can an administrator verify?</strong></summary>

The service uses HMAC-SHA256 to derive an event key, an opaque consent reference and a commitment to the saved event payload. The registry receives those values and the event type. Transaction rows, account numbers and loan schedules stay off-chain.

Verification recomputes the local commitment and checks the registered event. A match shows that the recorded event agrees with the ledger. It cannot establish that the bank’s original data was accurate. Pending and failed submissions still need confirmation.

The application audit log separately records activities such as delivery and denied reads. The screenshot walkthrough runs with the ledger disabled. [Four-validator experiment](tests/results/RESULTS.md)

</details>

## Security and privacy

| Decision | Enforcement |
| --- | --- |
| Who may request records? | The lender must be associated with the application. The purpose, categories and dates travel with the request. |
| Which account may be read? | The FIP checks active status, expiry, category, bank, ownership and the exact approved account. Another account held by the same person cannot substitute. |
| Can the lender reopen a report? | Each read checks the requesting institution and current consent. A historical delivery alone cannot authorise a new read. |

The recorded purpose tells the customer why the records are requested. ConsentChain cannot enforce how someone uses a copy after it leaves the platform.

## Reliability engineering

<details>
<summary><strong>What happens if a partner times out or the ledger goes offline?</strong></summary>

- **Transactional outbox.** When auditing is enabled, a consent transition and its audit event share a database transaction. A scheduled worker picks up pending and failed events in batches of up to 50. The HTTP request can finish before ledger confirmation.
- **Partner retries.** The client retries eligible reads, updates and selected writes on I/O errors or HTTP 500, 502, 503 and 504. The one-use bank code exchange is excluded because the bank may have consumed the code.
- **Concurrent decisions.** Consent versioning helps detect conflicting changes. The aggregator checks authorisation again after fetching the bank response.
- **Operations.** Administrators can inspect failed synchronisations, retry eligible operations and check partner health. A lost acknowledgement can still require reconciliation.

</details>

## Technology stack

![Java 21, Spring Boot, React 19 and Besu QBFT](docs/stack.svg)

React and Vite serve the portals. Spring Boot and JPA manage two MySQL databases. Disposable tests use H2. Solidity and Hyperledger Besu provide the optional audit path.

## Getting started

<details>
<summary>Run the interactive demo with MySQL on Windows</summary>

Use the [disposable validation guide](docs/architecture-and-demo.md) to run all four roles without installing MySQL or starting a ledger. To run the interactive application on Windows, open PowerShell in the repository root. Set up an isolated local MySQL instance using the [local setup guide](run-scripts/RUN_ORDER.md) and configure a private `.env` from `.env.example`. Preserve existing credentials. The local setup scripts require fresh databases. For a hosted demo, follow the [Docker Compose deployment guide](deploy/README.md).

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

</details>

[Optional Besu network and audit setup](docs/blockchain-setup.md)

For an isolated walkthrough, use the commands below. It creates temporary logins and in-memory data, exercises all three cases and saves the screens under `target/portfolio-screens/`. It leaves the persistent demo databases untouched.

<details>
<summary><strong>Run the screenshot walkthrough on Windows</strong></summary>

Use JDK 21, Maven, Node 22, Python 3.11+ and Microsoft Edge. Run from the project root in PowerShell with ports 18081 and 18082 free. The fixed statement window requires a system date on or after 19 December 2026.

```powershell
mvn.cmd -f bank-service/pom.xml test
mvn.cmd -f aggregator-service/pom.xml test
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
python -B tests/disposable.py --disposable --portfolio
```

The launcher uses the compiled Maven test classpaths. It shuts down its own processes when finished. For persistent MySQL setup, read the [local development guide](docs/architecture-and-demo.md) first. The setup scripts stop if either schema already exists.

</details>

## Testing

**20 December 2026** · [120 tests passed](docs/demo-results.md). Frontend lint and production build passed. Independent calculations matched all 72 projected instalments across the two simulated loans.

### Previously recorded experiments

| Evidence | Recorded result | Scope |
| --- | --- | --- |
| Three borrowers | 4 accounts, 72 transactions, 2 prior loans | Six monthly periods, 18 entries per account. The selected report contains only one account. |
| [Four-role journey](tests/validation/RESULTS.md) | 148 expected HTTP responses including negative tests and polling | Separate H2 fixture with 84 transactions. Five lender retries after revocation returned 403. |
| [HTTP samples](tests/validation/RESULTS.md) | 416 of 416 passed | Local workload. A two-client admin login took 12.233 seconds at the slowest. |
| Browser checks | 56 views at 390 and 1366 CSS pixels | No page-level horizontal overflow in the checked views. |
| [Besu experiment](tests/results/RESULTS.md) | 12 original matches, 36 rejected variations and 8 matching lifecycle proofs | Four validators. Three comparisons per original changed the expected values. No block was modified. |

<details>
<summary><strong>Test suites and interpretation</strong></summary>

The current run passed 79 aggregator, 25 bank, 13 frontend and 3 contract tests. The benchmark figures above come from earlier, separate runs. The screenshot run uses the three fictional borrowers. The HTTP benchmark uses a separate fixture spanning seven calendar months. The ledger measurements come from a separate run with Besu enabled.

These samples describe local behaviour. They do not establish production capacity, and a layout check cannot assess every screen for readability. [Reproduction notes](tests/README.md)

</details>

## Project limitations

This academic sandbox uses fictional bank records and simulated institutions. It has no regulatory approval, live banking connection, automated credit scoring or fund disbursement. The lender enters the decision.

The services persist short-lived, one-use bank authorisation state. The [hosted demo](deploy/README.md) uses private MySQL schemas and deployment-specific credentials. Real integrations would still require reconciliation and recovery testing. [Open engineering issues](docs/four-role-gap-audit.md)

## Further reading

[Local test results](docs/demo-results.md) · [API contracts](docs/api-contracts.md) · [Architecture and upgrade notes](docs/architecture-and-demo.md) · [Besu setup](docs/blockchain-setup.md) · [Research figures](docs/paper/README.md)

## Contributors

**Sakshi Gharat** · **Anushkaa Patil** · **Bhunesh-naik** · **Rohit Mahajan**

Run `git shortlog -sn HEAD` in a checkout to see all author names and aliases recorded in Git.

---

[Academic demo · Fictional data](#project-limitations) · [Back to ConsentChain](#consentchain)
