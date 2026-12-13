# ConsentChain test accounts

## Bank customers (net-banking, used when an AA user LINKS an account)
| Name | PAN | Net-banking user / pass | Accounts | Profile |
|---|---|---|---|---|
| Ramlal Patil | ABCPL1234D | ramlal.patil / REDACTED | HDFC AC1000234567, SBI AC2000998877 | farmer, ongoing tractor loan, **2 accounts** (tests account chooser) |
| Anita Sharma | BXYPS5678E | anita.sharma / REDACTED | HDFC AC1000234568 | salaried, closed personal loan |
| Vikram Deshmukh | CQRTV9012F | vikram.deshmukh / REDACTED | ICICI AC3000556644 | risky, DEFAULTED loan |
| Priya Nair | DKLMN4567P | priya.nair / REDACTED | HDFC AC1000234569 | high balance, **no loans** |
| Rahul Verma | EFGHJ8901Q | rahul.verma / REDACTED | SBI AC2000998878 | irregular income, 2 loans |
| Meera Iyer | PQRST1234R | meera.iyer / REDACTED | ICICI AC3000556645 | tiny balance, **no loans** |

## AA users (created by seed-users.ps1; login at /aa/auth/login). PAN must match the bank customer.
| Username | Password | PAN |
|---|---|---|
| aa.ramlal | REDACTED | ABCPL1234D |
| aa.anita | REDACTED | BXYPS5678E |
| aa.vikram | REDACTED | CQRTV9012F |
| aa.priya | REDACTED | DKLMN4567P |
| aa.rahul | REDACTED | EFGHJ8901Q |
| aa.meera | REDACTED | PQRST1234R |

## Institution users (frontend login tab "FIP / FIU": Institution ID + Username + Password)
| Role | Institution ID | Username | Password |
|---|---|---|---|
| FIP | HDFC | hdfc.fip | REDACTED |
| FIP | SBI | sbi.fip | REDACTED |
| FIP | ICICI | icici.fip | REDACTED |
| FIU | BAJAJ | bajaj.fiu | REDACTED |
| FIU | CREDITCO | creditco.fiu | REDACTED |

## Admin (Admin tab; created at aggregator startup from env)
admin / REDACTED   (AA_ADMIN_BOOTSTRAP_USERNAME / _PASSWORD)

## Scopes: ACCOUNT, TRANSACTIONS, LOANS.  Date window for "last 6 months": today-6mo .. today.
