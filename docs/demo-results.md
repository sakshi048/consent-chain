# ConsentChain demo verification

**20 December 2026 · Local development services · Synthetic records**

The run used the local MySQL services, a production build of the React client in headless Edge, and the configured Besu audit integration. Each borrower used a separate consent. Institution names identify simulated roles.

## Outcomes by request

| Customer and application | Bank and statement window | Observed outcome |
| --- | --- | --- |
| Ramlal · LA-7F5ADEAB29894A1E | No bank selected | Customer rejected the account-only request. No report was delivered. |
| Ramlal · LA-196DD421F615484B | HDFC •4567 · 20 Jun to 20 Dec 2026 | 17 transactions and a closed tractor loan. Simulated disbursement of ₹1,80,000. |
| Vikram · LA-D58E351775CD47FE | ICICI •6644 · 19 Jun to 19 Dec 2026 | 18 transactions and one defaulted vehicle loan. The lender viewed the report, then the customer revoked consent. No lending decision was made for this scenario. |
| Anita · LA-42563BF15DF44133 | HDFC •4568 · 19 Jun to 19 Dec 2026 | 18 transactions and an empty authorised loan history. Simulated disbursement of ₹4,20,000. |

Ramlal's earlier screenshots document his submission and customer decisions. This run completed the other two applications and rechecked both repayment schedules and all four consents. The two new reports each contained transactions only for the selected account and only within the specified dates. The portal screenshots use masked account suffixes. [Final queue](screenshots/bajaj-applications.png) · [Lender dashboard](screenshots/bajaj-final.png)

## Revocation check

1. While consent `CONSENT-72D09C5B` was active, Bajaj successfully opened [Vikram’s statement](screenshots/vikram-report.png) for `REQ-F82B52B8-8739-4C45-99E9-7346D223E0BC`.
2. Vikram [withdrew permission](screenshots/vikram-revoked.png). An authenticated GET of the same report endpoint returned HTTP 403.
3. Opening the same URL in the lender portal showed [Report access blocked](screenshots/vikram-blocked.png) with no transaction table. The [filtered log](screenshots/vikram-denial-log.png) recorded two denied reads, the API check and the browser check.

The earlier delivery remains recorded. This test covers reopening the report through ConsentChain. It cannot establish deletion of previously exported data.

## Ledger verification

| Consent | Events with matching proofs |
| --- | --- |
| CONSENT-DFAE2AA9 | CREATED, REJECTED |
| CONSENT-8086AD04 | CREATED, APPROVED |
| CONSENT-72D09C5B | CREATED, APPROVED, REVOKED |
| CONSENT-769108C5 | CREATED, APPROVED |

The administrator check returned both `verifiedOnChain=true` and `currentTermsMatch=true` for all nine events on recheck. Vikram's revocation proof was initially pending, then matched after the asynchronous submission. Ramlal’s second creation had an already-recorded marker. Nine proof matches do not imply nine new transactions. Delivery, lender reads and loan decisions are separate application records. [Vikram's proof results](screenshots/vikram-besu.png)

## Repayment checks

Both simulations used 10.50% fixed annual interest. For Anita the rate was chosen to match Ramlal's example. The lender decision is a scripted demonstration. An independent decimal calculation checked each due date, principal, interest, payment and closing balance. Interest was rounded half up to paise each month on the outstanding principal. The final payment cleared the remainder.

| Application | Instalments | EMI | Last payment | Total interest | Total projected repayment |
| --- | ---: | ---: | ---: | ---: | ---: |
| Ramlal | 24 | ₹8,347.69 | ₹8,347.64 | ₹20,344.51 | ₹2,00,344.51 |
| Anita | 48 | ₹10,753.42 | ₹10,753.38 | ₹96,164.12 | ₹5,16,164.12 |

All 72 projections matched. Both end with a zero projected balance. No funds moved or repayments occurred.

## Test suites

| Local check | Result |
| --- | --- |
| Aggregator · Maven | 79 passed, 0 skipped |
| Bank · Maven | 25 passed, 0 skipped |
| Frontend · Node | 13 passed, 0 skipped |
| ConsentAuditRegistry · Hardhat | 3 passed |
| Frontend · ESLint and Vite build | Both passed |

Run the suites from the repository root with the project dependencies installed.

```powershell
mvn.cmd -f aggregator-service/pom.xml test
mvn.cmd -f bank-service/pom.xml test
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build
npm.cmd --prefix blockchain test
python -B tests/validate_final.py
```

The last command validated archived evidence for 148 journey calls, 416 HTTP samples, 56 browser views and the earlier ledger experiment. It did not repeat the historical workload. Those counts are separate from the 120 tests above. [Test methodology](../tests/README.md)
