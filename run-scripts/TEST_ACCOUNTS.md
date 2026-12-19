# Local demo accounts

For the prepared workspace, see DEMO_CREDENTIALS.md in the repository root. That private file is excluded from Git. Never use these demo accounts on a hosted deployment.

For a fresh MySQL setup, fill the ignored .env using the names in .env.example. Use a separate password for each account. The setup script hashes the three net-banking passwords before importing the SQL seed. Changing .env alone does not update existing database logins.

For a self-contained demo without local credentials, use the [disposable screenshot workflow](../tests/README.md).

## Six-month statement demo

Use 19 June through 19 December 2026. Each period starts on the 19th and ends the following month on the 18th, except the last period which includes 19 December. Four accounts each have 18 transactions. The two bank history rows describe earlier loans. The AA queue starts empty.

| Applicant | Account | Existing loan | New application | Term | Employment | Monthly income |
|---|---|---|---|---|---|---|
| Ramlal | HDFC 4567 | Tractor loan 250000, CLOSED | Business 180000 | 24 months | Self-employed | 45000 |
| Vikram | ICICI 6644 | Delivery vehicle loan 180000, DEFAULTED | Business 250000 | 36 months | Self-employed | 25000 |
| Anita | HDFC 4568 | No history | Vehicle 420000 | 48 months | Salaried | 85000 |

1. Use separate browser profiles for each role. In the customer portal, link the matching account, save a loan draft for BAJAJ and submit. The application reference is generated automatically.
2. In Applications, BAJAJ starts review and requests Account, Transactions and Loans for the dates above. These categories are for the full demonstration.
3. The customer approves the chosen account. Select HDFC 4567 for the tractor loan. Ramlal also has SBI 8877, which is deliberately separate.
4. The matching FIP verifies the account. The customer confirms delivery. Inspect the report in the lender portal. A new borrower should have an empty authorized loan section.
5. For a revocation demonstration, open Vikram's report, revoke as Vikram and try the lender report again. Inspect the denial in the administrator audit log.

The separate research fixture in tests/demo_fixture.py remains unchanged. Use the [screenshot generator](../tests/README.md) to replay the three profiles without changing local MySQL.
