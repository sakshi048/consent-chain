# ConsentChain | Four-role workflow audit

## Validation update, 19 December 2026

The 16 December inventory below is a historical backlog. Its original line numbers and proposed policies describe that snapshot. The current workflow and test setup are in [the architecture guide](architecture-and-demo.md). This review covers the demonstrated paths and known gaps. It is not a certification or an exhaustive security assessment.

| Role | Demonstrated workflow | Evidence | Remaining risk |
|---|---|---|---|
| Customer | Link through the hosted callback, select an account, approve, reject, confirm delivery and revoke. Track the loan and schedule. | The journey rejects code replay, another user's submission and cross-user account release. | Only the first fixture customer completes the entire loan. Identity recovery and real bank KYC are outside the simulation. |
| Lender | Start from a submitted application, preview terms, filter requests, reopen a report and issue a loan offer. | Real browser checks cover the composer, details, refresh, transaction ledger and revoked-report alert. The API denies five lender reads after revocation. | Revocation cannot undo a prior disclosure. Withdrawal and corrections of pending invitations need product rules. |
| Bank | Review only routed requests, hold, verify and enforce the selected account, consent state, expiry, scope and date range. | The bank policy tests reject another account at the same institution, missing binding, wrong PAN, wrong bank, revoked and expired grants. The API blocks release while held. | Partner calls still rely on the simulated trust boundary. An independent single-use snapshot protocol is open. |
| Admin | Inspect linked accounts, consent state, audit entries and partner operations. | The journey checks masking, lender denial on admin routes, report alerts and denial of access to the loan schedule. The browser visits all nine admin views. | Separation of duties for operational retries and retention controls need further review. |

### Critical findings revisited

- B01. The three direct AA data reads now return 403. Only request-bound execution can fetch data through the AA. The offline journey exercises all three while the bank has a hold in place.
- B02. The bank resolves a local account ID during registration and validates it for each scope. Old grants without a binding fail closed on new delivery.
- B03 and X02. Completed AA requests prevent duplicate delivery. The lender's stored result is immutable. A partner timeout between remote receipt and local commit still needs reconciliation by a durable delivery ID. Independent consumption across retries and multiple bank scopes remains open.
- X01. Optimistic consent versioning rejects a stale save after expiry. The worker rechecks the deadline after registration. The delivery service checks the grant again after collecting the scopes. This does not prove every interleaving against MySQL and a remote partner.
- F13 through F15. Bank and lender details load by route ID, cancel superseded reads and signal lookup errors. Dashboard summaries still count historical deliveries after a grant ends.

The [validation report](../tests/validation/RESULTS.md) records the measured samples. Test names include `FipDataPolicyTest`, `DataRequestExecutionSecurityTest`, `ReportAccessTest` and `AggregatorServiceApplicationTests`. The browser checks measure document overflow at two widths. They do not replace keyboard, screen-reader or device testing.

---

## Historical review

16 December 2026 · Base 9ee6d1e plus the current uncommitted routing changes. This is an audit of the academic simulation. It does not certify regulatory compliance.

## Decision for a lender

Start with an application reference and the intended use. Match the customer privately, check existing requests, then show the minimum scope and dates for the chosen purpose. A PAN match by itself does not verify identity, grant permission, or establish that the FIU may see every bank.

| Field | Example underwriting request on 16 Dec 2026 | Meaning |
|---|---|---|
| Statement period | 16 Jun–16 Dec 2026 | Historical transactions, inclusive. If six complete calendar months are required, use 1 Jun–30 Nov instead. |
| Decision deadline | 19 Dec 2026, 18:00 IST | Proposed example deadline for an unanswered invitation. |
| Access window | After approval and bank confirmation, through 23 Dec 2026, 18:00 IST | One authorized fetch, with a future cutoff. No fetch after the cutoff or revocation. |
| Data life | Defined separately by the purpose policy | Controls how long the recipient can keep the delivered copy. |
| Monitoring | Separate consent after the relevant loan event | A future schedule can cover later dates. Each actual fetch must end at or before the current available date. |

Dates above are illustrations. [ReBIT customer protection standards](https://specifications.rebit.org.in/artefacts/NBFC-AA_Standards_to_enhance_customer_protection_and_user_experience_in_AA_Framework_v1.0.pdf#page=5) distinguish validity, FI data range and frequency. [Sahamati CT001](https://sahamati.org.in/aa-fair-use-template-library/aa-consent-template-id-ct001/) describes one-time underwriting and fresh consent for updated information. [CT003](https://sahamati.org.in/aa-fair-use-template-library/consent-template-id-ct003-account-monitoring/) describes periodic monitoring. Treat template limits as ceilings for the relevant use case, never universal defaults.

## Repeat request decision table

Proposed project policy. Scope comparison to the authenticated FIU, resolved customer, application, purpose, normalized scopes, dates and access terms. Keep the application reference distinct from the transport request ID. Compare on the server, including concurrent submissions. Never use a global PAN-only block.

| Situation | Expected behavior |
|---|---|
| Same request ID, same normalized terms | Return the existing record and current status, even after approval. |
| Same ID, changed terms | Conflict. Preserve the original. |
| New ID, same application and terms, pending | Open the existing request. Offer a rate-limited reminder. |
| Same, registration pending or approved but undelivered | Show bank progress or await the customer's send confirmation. |
| Same, delivery failed or acknowledgement uncertain | Reconcile the original delivery before retry. Do not create another consent. |
| Same, delivered | Open the existing receipt or retained result if still available and permitted. No second fetch. |
| Fresh data needed or material change | Explain the change, link the new version and obtain fresh approval. Never expand an old grant. |
| Rejected, revoked or expired | No automatic resend. Require a justified new request, preserve history and apply an anti-spam policy. |
| Same customer, different loan application | Allow a separate request with its own reference. Never reuse consent silently. |
| Same borrower, different lender | Isolate all records. Do not reveal another lender's application or duplicate status. |
| Underwriting changes to monitoring | Separate purpose, disclosure, activation event, frequency and expiry. |

## Findings and acceptance checks

P0 means address before claiming correct consent enforcement. P1 means address before a multi-role demo. P2 means operational or UX improvement. “Risk” denotes a scenario to reproduce, “Design” a proposed capability. Other entries are source observations. File names identify the relevant implementation. Java sources live under the aggregator service unless marked Bank. JSX resides in frontend/src. Line numbers refer to this working tree.

### FIU · loan application and request tracking

| ID | Priority | Evidence and gap | Acceptance check |
|---|---|---|---|
| F01 | P1 | FiuCreateRequest.jsx 18 and AaDataRequest.java have no application reference. | Two loans for the same customer remain separately identifiable. |
| F02 | P1 | FiuCreateRequest 26–34 validates the customer only at final submission. | Provide a private match step tied to the application. Show a masked confirmation without exposing the customer's banks. |
| F03 | P1 | AaDataRequestService 91–99 resolves the PAN before checking the FIU allowlist. | Verify institution eligibility first and use a neutral failure for an unavailable match. |
| F04 | P1 | AaDataRequestService 164–175 looks up duplicates by request ID alone. | Two simultaneous equivalent submissions with different IDs produce one actionable invitation. |
| F05 | P1 | FiuCreateRequest 16–33 stores retry identity only in a component ref. | Refresh after timeout and resume the same request without a new UUID. |
| F06 | P1 | JSON signature and stored comma-separated scope comparison depend on checkbox order. | Reordering identical scope values must not create a new request or conflict. |
| F07 | P1 | Purpose is free text. No underwriting/monitoring distinction, use-case limits or loan event. | Apply purpose templates server-side. Disable unsupported periodic requests clearly. |
| F08 | P1 | FiuCreateRequest 64–74 has a single date pair. ConsentService 211 hardcodes 30 days from creation. | Show history, decision deadline, access window, frequency and data life separately before submit. |
| F09 | P1 | AaDataRequestService checks order and future end but has no lookback limit or sample coverage check. | Reject excessive ranges under the selected policy. Warn about partial sample coverage. |
| F10 | P2 | FiuCreateRequest 10–13 calculates today once and uses month rollover. | Recompute at midnight and clamp month ends. A 31 Aug anchor should not silently roll February into March. |
| F11 | P1 | ACCOUNT is preselected and the form never states which fields leave the bank. | Show field previews and require purpose-appropriate selection. Explain balance snapshots and account identifiers. |
| F12 | P1 | FiuDashboard 159 searches request ID, purpose, provider and status. No stable masked applicant or case label. | Distinguish two similar loan requests without displaying full PAN. |
| F13 | P1 | FiuDashboard 161–181 depends on the full list to resolve a detail URL. Missing IDs can remain on loading. | Direct detail loads resolve to a record, an unavailable message or a retry action. |
| F14 | P1 | Risk. FIU detail calls update shared state without a request-version guard. | Navigate A → B with A delayed. Only B's consent, audit and result may render. |
| F15 | P1 | FiuDashboard 167–170 converts failed audit reads to an empty list. | Distinguish unavailable, disabled, pending and genuinely empty audit history. |
| F16 | P1 | FiuDashboard 78–86 hides empty sections if another scope returned data. | Show a separate result for each requested category, including zero records and incomplete coverage. |
| F17 | P2 | FIU list filters in memory. Transaction pagination does not paginate request history. | Server paging, date filtering and sorting preserve selection and filter state. |
| F18 | P1 | Design. No lender withdrawal or correction path for a pending mistaken request. | Withdraw before approval, invalidate the prior invitation and display the reason to both parties. |

### AA customer · identity, choice and control

| ID | Priority | Evidence and gap | Acceptance check |
|---|---|---|---|
| C01 | P1 | AuthService 45–81 checks PAN presence and lookup. User.java has no PAN uniqueness annotation. Risk of concurrent duplicates. | Enforce normalized format and uniqueness at persistence. Inspect existing duplicate rows before migration. |
| C02 | P1 | AccountService 73–117 verifies PAN during bank exchange, after AA registration. | Separate self-declared profile from bank-verified identity. Provide a recovery path for an incorrectly claimed PAN. |
| C03 | P1 | AccountService 55–97 stores authorization state in memory. Expired and abandoned entries lack cleanup there. | Expire unused entries and provide a safe restart flow after server restart or callback expiry. |
| C04 | P1 | BankAuthorizationCallback 27–44 returns to accounts without the original consent context. | After linking, resume the exact pending request and refresh eligibility without automatically approving. |
| C05 | P1 | AccountService 30–39 supplies a boolean. AaDashboard 354–381 hides ineligible accounts. | Explain unavailable banks separately from no links or a failed account lookup. |
| C06 | P1 | AaDashboard 374 uses radio buttons. AaDataRequest stores one approved account. | Explicitly label one-account coverage. A multi-bank design needs separate grants, statuses and partial results per selected account. |
| C07 | P1 | AaDashboard 370 and 386 handle legacy bank-specific and new bound requests differently. | Show the pinned account during registration and after delivery, including when several accounts share one bank. |
| C08 | P1 | ConsentService 204–211 and PartnerSyncService 140–152 keep approval in PENDING until confirmation. Dashboard counts it as awaiting the customer. | Split “Your decision needed” from “Waiting for bank” and “Bank failed”. Exclude submitted decisions from action counts. |
| C09 | P1 | AaDashboard 384 requires registration NONE for both decision buttons. ConsentTimeline errors can leave registration unknown. | Explain disabled decisions and offer a decision-state retry independent of the audit feed. |
| C10 | P1 | PartnerSyncService 84–89 blocks rejection after any registration attempt. Failed registration can strand the customer. | Provide cancellation with bank reconciliation, ensuring late success cannot reactivate withdrawn consent. |
| C11 | P1 | AaDashboard 15–16 parses date-only fields as instants and local timestamps without an explicit offset. | Preserve calendar dates across zones. Display the expiry zone and exact cutoff. |
| C12 | P1 | AccountController exposes link and list operations without a disconnect flow. | Specify how disconnect affects active grants, retries, and historical receipts. |
| C13 | P2 | Design. No durable per-customer decision receipt with all approved terms in the current details flow. | Retain a readable versioned receipt with scope, selected source, time, purpose, recipient and outcome. |
| C14 | P1 | AaDashboard 117–132 retains old data on partial failure and offers a generic retry. | Mark stale data explicitly and suppress decisions until current account and consent state is verified. |
| C15 | P1 | AaDashboard 354–386 uses the same provider fallback for an unassigned request and some terminal states. | A rejected unassigned request must say “No account shared”, never “Choose below”. |

### FIP · provider and delivery

| ID | Priority | Evidence and gap | Acceptance check |
|---|---|---|---|
| B01 | P0 | Risk. FipDataController 33–127 checks the owner. The direct read path lacks the main executor's local active-status and selected-account checks. | Centralize grant checks on every read. During delayed bank revocation the AA must deny new reads immediately. Test with synthetic data only. |
| B02 | P0 | Bank FipConsentService 63–103 stores bank and PAN, with no approved-account reference. Bank FipDataService 109–117 verifies customer and provider. | Enforce an opaque account binding at the bank, including two accounts at the same bank for one PAN. |
| B03 | P0 | Bank FipDataService 48–85 validates scope and expiry but does not track consumption of a one-time grant. | Deduplicate the whole logical fetch across scopes and retries. A completed grant cannot initiate a fresh snapshot. |
| B04 | P1 | Bank FipDataService 156–169, 192–216 and 272–275 return current balance, date-filtered transactions and account-level loans under one period label. | Define scope-specific semantics. Show snapshot time and loan coverage. Never present a current balance as historical. |
| B05 | P1 | DataRequestExecutionService 149–161 sends a full account number in the account result. FiuDashboard 80 masks it only during rendering. | Minimize at serialization. Confirm an unnecessary full identifier never reaches the recipient payload. |
| B06 | P1 | FipDashboard 13 and 105 still label approved requests as awaiting account selection. | Bound requests say “Awaiting customer delivery confirmation”. Keep different wording for legacy requests. |
| B07 | P1 | AaDataRequestService visibility list and ResourceAuthorizationService omit EXPIRED request history. | Retain appropriately scoped historical metadata for previously assigned banks without allowing expired data access. Never expose unassigned requests. |
| B08 | P1 | FipDashboard 110–135 shares the stale detail, missing-record and silent audit error patterns of the FIU screen. | Exercise rapid navigation, unavailable consent, failed audit, and expired links independently. |
| B09 | P1 | Bank FipConsentService 63–79 checks identical active replays before the new validity check. Risk of acknowledging a stale registration. | Reject an expired replay even if its stored status has not been swept. |
| B10 | P1 | FipDataService in the aggregator sends account numbers in request URLs. FipDataController returns raw exception messages. | Use opaque handles, redact logs, and return safe typed failures with correlation IDs. |
| B11 | P1 | FipDashboard 164 explicitly reads aggregator status. It cannot independently attest to bank-side completion. | Clearly label the source and expose reconciliation status between bank acknowledgement and AA state. |

### Admin · recovery, evidence and operations

| ID | Priority | Evidence and gap | Acceptance check |
|---|---|---|---|
| A01 | P1 | AdminDashboard 101–115 replaces failed datasets with empty arrays. Counters can read zero while requests fail. | Show unavailable or last successful value with timestamp for each failed source. |
| A02 | P1 | AdminController 56–95 returns full lists. AdminDashboard loads them together on refresh. | Use aggregate counts, per-tab paging and bounded history queries. |
| A03 | P1 | AdminDashboard 177–185 displays time, user, action and description. No structured request-to-consent drill-through. | Trace case → consent → selected bank → operation → delivery without exposing raw financial records. |
| A04 | P1 | AdminController 99–101 and PartnerSyncService 76–81 queue a retry without an operator reason or an audit write in that path. | Record actor, time, reason, prior state and outcome. Require a deliberate confirmation. |
| A05 | P1 | AdminDashboard 125–136 and 226 support partner retries. Delivery failures are a separate workflow. | Provide read-only delivery reconciliation and direct the customer to confirm any new send. Admin cannot grant consent. |
| A06 | P1 | IntegrationHealthService 34–59 probes a generic bank health path for both FIU and FIP. | Separate reachability, configuration and last successful business operation. Simulate one failed partner function. |
| A07 | P1 | BlockchainAuditService 101–108 commits purpose, dates, FIU and scopes but omits the chosen provider and account binding. | Version the evidence format. Bind the approved source through a keyed opaque reference and preserve verification of old records. |
| A08 | P2 | ConsentExpiryService records expiry locally. BlockchainConsentEventType has no expiry event. | Identify which actions have local versus on-chain evidence. Avoid presenting every timeline item as a blockchain proof. |
| A09 | P1 | AdminViews.ConsentSummary omits provider, scopes and requested dates. | Show the minimum operational terms needed to identify a mismatch, keeping account numbers and PAN masked. |
| A10 | P1 | The MySQL enum upgrade is a manual script covering a specific old schema. | Add versioned schema checks for old and fresh installations. Never shrink an unknown enum or reset a user's database during an upgrade. |
| A11 | P2 | PartnerSyncOperation 75–93 retains cumulative attempts after manual retry. | Document the retry budget and show the next attempt, total attempts and terminal escalation owner. |

### Cross-role consistency and testing

| ID | Priority | Evidence and gap | Acceptance check |
|---|---|---|---|
| X01 | P0 | Risk. ConsentService 247–298, 318–360, 393–419 and PartnerSyncService 140–152 do not share a single guarded transition for consent changes. | Run concurrent approve/reject, revoke/send and expiry/registration tests. No late response can reactivate a terminal consent. |
| X02 | P0 | Risk. DataRequestExecutionService 54–191 performs remote delivery inside a database transaction. Bank FiuDataRequestService 126–134 preserves immutable delivered results. | Simulate an acknowledgement lost after receipt. Reconcile by delivery ID and payload digest. Never fetch a different snapshot as a retry. |
| X03 | P1 | PartnerSyncService 123–135 sends the original FIU request without a bank for customer-selected routing. Later assignment is not represented by that create operation. | Distinguish original terms from approved source and reconcile both services by request and consent IDs. |
| X04 | P1 | AaDataRequestService 103–114 permits USER creation with a default bank. FIU mirror enqueue at 231–232 is FIU-only. | Define a complete customer-initiated flow or retire that unsupported path. A valid request must have a recipient record before delivery. |
| X05 | P1 | ConsentController also exposes standalone consent creation. ConsentService 78–95 checks existing requests but lacks a standalone request-level uniqueness policy. | Decide whether standalone consent is supported. Ensure one purpose, one owner and explicit association with the correct request version. |
| X06 | P1 | ConsentExpiryService 25–36 preserves delivered status. AaDataRequestController 105–124 gates retained results by delivery status without a distinct data-life deadline. | Preserve a receipt while enforcing a separate retention policy for access to the actual payload. |
| X07 | P1 | ConsentExpiryService processes at most 50 rows per invocation. UI counts use persisted status. | Run a backlog test. Hide invalid actions at the precise cutoff and enforce the same cutoff on the server. |
| X08 | P1 | run-scripts/e2e-test.ps1 51–58 creates a second consent and expects immediate ACTIVE. tests/role-journey.mjs uses account-bound approval and waits for registration. | Reconcile the scripts in a disposable environment. Assert one consent and eventual activation, failure and cancellation. |
| X09 | P1 | The new routing regression uses different banks. It does not establish bank-side same-bank isolation or multi-bank delivery. | Add two accounts at one bank, another bank, one ineligible link, another owner and an unlinked customer. |
| X10 | P1 | RequestError.java collapses unexpected failures into a generic response. | Log a sanitized operation and correlation ID. Give the user a safe action and show whether the decision was saved. |
| X11 | P1 | DataRequestExecutionService 158–184 uses exception text for some persisted and forwarded errors. | Use allowlisted reason codes. Assert that internal details never appear in customer, bank, lender or admin views. |
| X12 | P1 | Risk. Bank registration and FIU creation are independent queued operations. A failed FIU creation can outlast approval. | Simulate recipient downtime. Show synchronization state, retain approval, and gate sending until recipient readiness is confirmed. |

## Recommended implementation order

1. **Consent enforcement** — B01–B03, X01–X02. Demonstrate one authorized account, a single logical fetch and safe terminal transitions.
2. **Loan workflow** — F01–F12, X03–X06. Add case references, purpose, date separation, duplicate resolution and retention controls. Keep monitoring unavailable until supported end to end.
3. **Customer decisions** — C01–C15 and B04–B08. Make the approval screen truthful and recoverable. Decide whether multi-bank coverage belongs in this release before changing the data model.
4. **Operations and regression** — Complete remaining items, reconcile existing test scripts, then test representative real browser journeys against isolated services.

## Evidence boundaries

This pass reviewed the working source and compared it with the linked references. Node reproduced two date edge cases using the app's expressions. Subtracting six months from 31 Aug 2026 produced 3 Mar 2026, and rendering the date-only string 2026-12-16 in America/Los_Angeles produced 15 Dec. No live financial requests, approval decisions, migrations or deployment were performed in this audit. Concurrency, failure injection, multi-bank processing and bank-side enforcement scenarios are proposed acceptance tests. Prior passing unit tests do not prove those scenarios.
