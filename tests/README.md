# Four-role API integration test

## Portfolio screenshots

Build both services with Maven tests and build the frontend first. From the repository root, run `python -B tests/disposable.py --disposable --portfolio` on Windows with Edge installed. This mode loads only the synthetic INSERT statements from the six-month bank seed into isolated H2. It does not read local MySQL credentials. It creates the applications, checks all three scopes, generates a sample offer and tests revocation. Rebuild the captures under `target/portfolio-screens/` on or after 19 December 2026. The public screenshots contain fictional records. Never run these tests against real accounts.

## Automated disposable run

Use the [Windows setup and architecture guide](../docs/architecture-and-demo.md#reproducible-local-check) for the full H2 and Edge journey. After both Maven test suites and the frontend build, run these commands from the repository root.

```powershell
$env:TEST_UI = "true"
python -B tests/disposable.py --disposable --offline
if ($LASTEXITCODE) { throw "Disposable journey failed" }
python -B tests/validate_final.py
```

The offline mode disables Besu and generates three bank customers, four accounts and 84 transactions. The browser checks include a transaction report, revoked report and the four dashboards. Files under `tests/validation/` are overwritten on each full run. The validator requires matching journey timestamps and uses the archived Besu files only to check earlier evidence. Do not combine the two runs into one latency sample.

## Manually provisioned fixture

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

## Customer-selected bank regression check

For a local MySQL database that still has the original eight audit actions, apply
[the lifecycle upgrade](../docs/databaseScripts/upgrade-consent-lifecycle.sql) once
to the aggregator schema. Never reset the database for this change. Restart the
aggregator with the project's Hibernate update setting so it adds the nullable
`aa_data_requests.approved_account_id` column before using the new form.

1. Link two accounts from different verified banks to the same fictional AA customer through bank authorization.
2. Submit a new FIU request with the customer's PAN, purpose, scopes and dates. Omit `fipId`. The request starts with no assigned bank. The FIU should see neither the linked-account list nor account IDs.
3. Open the customer's pending consent. Check that both accounts appear and no account is selected. Choose one. Approval sends `PUT /aa/consents/{consentId}/approve?accountId={linkedId}`. Only the selected bank should receive the registration.
4. Wait for bank confirmation. Reload the consent and verify the approved account is still selected. Delivery requires separate confirmation. A different account ID must fail even when both accounts belong to the same customer.
5. Check previously created bank-specific requests separately. They retain their original provider and require an account at that bank for delivery.

## FIU report and revocation

On a database using the legacy MySQL audit enum, run [the report alert upgrade](../docs/databaseScripts/upgrade-report-alerts.sql)
after the lifecycle upgrade and before starting the updated aggregator. Verify that the action column includes REPORT_ACCESS_DENIED.
The report endpoint requires active, unexpired consent even when the request still shows DATA_RECEIVED.
A rejected read leaves the delivery receipt intact and adds an event to the customer's consent timeline and admin audit history.
An already open report checks status every ten seconds while visible. Returning to the tab requires a new authorization check.
These controls cannot retract information already received or prevent screenshots.

The [synthetic transaction fixture](fixtures/transactions-jun-dec-2026.csv) has four demo accounts across three customers,
with three entries per account per calendar month. June through November 2026 gives 72 rows and December through the 17th adds 12.
Use it as a separate statement fixture. Do not append it to the rolling seed or match production data by account suffix.
The CSV has no database keys and is not loaded on startup. Balances and loan snapshots are separate from transaction flows.

## Loan application workflow

Use the [loan application schema](../docs/databaseScripts/loan-applications.sql) on the existing aggregator schema before starting the updated service. It requires the AA user table. The supplied demo database already has the table after this upgrade.

1. Open the customer portal at `/aa/dashboard#applications`. Save a draft, edit it, and check the masked PAN. The server derives the applicant from the signed-in AA identity.
2. Open `/fiu/applications` as the chosen lender in another session. A draft is private. Submit from the customer session and refresh the lender queue.
3. Start review. The applicant may withdraw until a consent request is created. The lender may decline with a reason or request financial records. Submission of the loan application never approves data access.
4. Open the consent form from the reviewed case. The request API takes purpose, scopes and dates. It derives borrower and institution from the case. Retry of the same normalized terms returns the original request. Changed terms conflict once the case has a request.
5. The customer can open the linked request from application history. The existing bank-confirmation and separate data-delivery workflow still applies. After bank registration, open the assigned FIP request and verify the linked account. The bank may also place a hold before verification. In the customer portal check the bank status and explicitly release the records. After delivery, open the financial report as the assigned lender and confirm the review.
6. Ask for clarification. Refresh the customer application and reply. Verify the question and response appear with timestamps in both sessions. No approval is allowed while the reply is pending.
7. Refresh the lender application and enter the fixed annual rate, calculate EMI, then approve the requested amount and tenure with a message. Check the sanction letter and print preview in both portals. Verify that changing the rate clears the quote. The demo accepts 0 to 100 percent with at most two decimal places. Interest rounds monthly to paise and the final payment accounts for rounding. Existing approvals without stored pricing have no letter. Check that the customer sees the decision and that another decision fails. Repeat on a separate case with a decline reason. Approval requires a delivered report and active consent. No money is transferred.
8. On another delivered case revoke consent before approval. Verify approval fails, report access is blocked, and the application can be declined with an explanation. Reapply the schema script for installations missing the loan_updates table.

A request from an FIU without an application through the previous direct POST route returns HTTP 409. Use `tests/role-journey.mjs` with disposable services for the application flow. The older PowerShell smoke script uses the superseded request contract.

## Offer, repayment and oversight

Apply the additive bank-review.sql migration once if Hibernate has not already added the three fields to aa_data_requests. Existing account-bound undelivered requests need verification. Historic unbound requests keep their original delivery rules.

- As the owner, accept or reject the offer once. A rejected offer is terminal. Only the assigned lender can simulate disbursement on acceptance. Verify that the final balance is zero. Calendar dates follow the disbursement day with month-end adjustment. No account balances change.
- The inbox shows current states for up to 20 recently updated submitted applications and 30 recent requests, or 30 selected administrator audit events. Read markers are scoped to the signed-in identity in this browser tab. Refresh runs every minute while visible.
- Admin alerts group blocked attempts within the latest 500 audit rows and include current delivery, partner and chain failures. These are review indicators. They do not prove malicious intent.
- On Admin > Blockchain audit, verify a submitted event against the configured private Besu network. Compare the stored snapshot with the current committed terms. A difference may reflect a later legitimate change. Unavailable or disabled networks cannot yield verified proof. Never put raw customer data on-chain.
- Run the four-role script against fresh disposable fixtures only. It now exercises FIP hold and verification, stale or unauthorized writes, rate approval, customer acceptance, a single simulated disbursement, schedule reconciliation and notification scoping.

## Local research run on Besu

Use a local-only QBFT chain 1337 with four validators and the repository's funded development writer. Keep private keys out of patches and research files. The contract is a separate benchmark instance. The script sends development-network transactions.

1. Use JDK 21, Maven, Python 3.10+, Node 22 and Windows Edge. Run both service Maven suites first. The Python launcher reads test classpaths from Maven Surefire XML. Use a trusted build. Build the frontend with npm run build.
2. Follow docs/blockchain-setup.md to start Besu, set the local DEPLOYER_PRIVATE_KEY and compile the contract with the locked dependencies in blockchain. Check that RPC is restricted to loopback. Never use the public demo signer on another network.
3. Archive tests/results before repeating the experiment. The commands replace the latest measurement files. Historical before-* files require a separate run of the earlier code.

~~~powershell
node blockchain/scripts/measure-qbft.cjs --local-demo
$env:TEST_UI = 'true'
python tests/disposable.py --disposable
python tests/summarize.py
~~~

The launcher uses loopback ports 18081 and 18082, separate H2 databases, random secrets and synthetic credentials. It terminates its own services. Each execution issues eight additional lifecycle records with different opaque event keys. The browser tests use a local test proxy. Run the summary after all checks pass.

For a paired queue test, use the same workload before and after the queue repository change, with the same UI and tools. Save copies of http.json, journey.json and browser.json under the before- prefix. This is a local exploratory benchmark. Keep database and ledger observations separate.
