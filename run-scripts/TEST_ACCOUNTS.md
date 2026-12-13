# ConsentChain local demo logins

These fictional demo credentials are for the local environment only. Run `setup-db.ps1`, start both backend services, then run `seed-users.ps1` to create the listed accounts.

## AA users

Use the **AA User** login option. After signing in, link the matching bank account with that bank customer's net-banking username and password, then review/approve requests.

| Name | Username | Password | PAN | Bank account(s) to link |
|---|---|---|---|---|
| Ramlal Patil | `aa.ramlal` | `REDACTED` | `ABCPL1234D` | HDFC `AC1000234567`; SBI `AC2000998877` |
| Anita Sharma | `aa.anita` | `REDACTED` | `BXYPS5678E` | HDFC `AC1000234568` |
| Vikram Deshmukh | `aa.vikram` | `REDACTED` | `CQRTV9012F` | ICICI `AC3000556644` |

## Bank-hosted authorization accounts

These are the fictional customer credentials entered only on the bank authorization screen when linking an account. They are not ConsentChain login credentials.

| Bank customer | Net-banking username | Password |
|---|---|---|
| Ramlal Patil | `ramlal.patil` | `REDACTED` |
| Anita Sharma | `anita.sharma` | `REDACTED` |
| Vikram Deshmukh | `vikram.deshmukh` | `REDACTED` |

## FIP and FIU institution users

Use the **FIP / FIU** login option and enter institution ID, username, and password.

| Role | Institution ID | Username | Password |
|---|---|---|---|
| FIP | `HDFC` | `hdfc.fip` | `REDACTED` |
| FIP | `SBI` | `sbi.fip` | `REDACTED` |
| FIP | `ICICI` | `icici.fip` | `REDACTED` |
| FIU | `BAJAJ` | `bajaj.fiu` | `REDACTED` |

## Administrator

Use the **Admin** login option. The account is bootstrapped when the aggregator starts from local `.env` values.

| Username | Password |
|---|---|
| `admin` | `REDACTED` |

## Demo data and flow

- The bank database contains 3 fictional customers, 4 accounts, 39 transactions, and 3 loan records. Transaction dates are generated inside the current six-month demo window.
- The aggregator starts with no sample consent or data request. Create a fresh request from the FIU portal after reset.
- For the Anita flow, Bajaj FIU requests PAN `BXYPS5678E` from HDFC; Anita signs in as `aa.anita`, links HDFC, reviews and approves the consent, then explicitly selects the linked account to release the approved data. The delivered transaction result appears in the FIU request details.
- Signup is for new AA identities. Use the seeded AA login for these three demo PANs; registering a PAN already in the seed correctly returns a conflict.
