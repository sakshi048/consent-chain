# Research figures

These seven PNGs use the filenames in the LaTeX draft. Figures 3 and 4 illustrate separate customer sessions. Figures 5 through 9 follow one ICICI request across the customer, bank, lender and administrator portals. All records are synthetic.

| Figure | File | Demo customer | What the image shows |
| --- | --- | --- | --- |
| 3 | [fiu_create_request.png](figures/fiu_create_request.png) | Ramlal | Bajaj requests account details, transactions and loan history for a six-month statement window. |
| 4 | [customer_consent_review.png](figures/customer_consent_review.png) | Anita | The customer reviews the purpose, expiry and data categories and selects one HDFC account. |
| 5 | [customer_active_revocation.png](figures/customer_active_revocation.png) | Vikram | The customer can revoke an active consent after delivery. |
| 6 | [fip_validation_release.png](figures/fip_validation_release.png) | Vikram | ICICI records verification of the selected account and confirms delivery. |
| 7 | [fiu_financial_statement.png](figures/fiu_financial_statement.png) | Vikram | Before revocation, the lender can inspect the ICICI report with 18 transactions and one prior loan. |
| 8 | [admin_blockchain_audit.png](figures/admin_blockchain_audit.png) | Vikram | The administrator verifies creation, approval and revocation against Besu. The interface displays abbreviated transaction hashes. |
| 9 | [access_denied_revoked.png](figures/access_denied_revoked.png) | Vikram | Reopening the same report after revocation produces an access denial. The earlier delivery remains visible. |

[implementation.tex](implementation.tex) replaces the System Implementation section in the draft. Keep the figures folder alongside the main TeX file and load graphicx. [Test evidence and limits](../demo-results.md)
