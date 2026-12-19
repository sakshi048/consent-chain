# Four-role validation

Started 2026-12-19T04:17:49.220Z UTC on loopback. Both Spring services used fresh H2 databases. Node v22.17.0 drove the workload with the blockchain disabled.

- 148 HTTP journey responses matched expected statuses, including negative tests and polling.
- Three direct reads returned 403. Six report reads returned 403, including five lender retries after revocation.
- The transaction-only grant delivered three rows per month for June through December 2026. The bank fixture contained 84 rows across four accounts and three fictional customers.
- Edge rendered 56 view checks across 390 and 1366 CSS pixels with zero document overflow. Internal scroll regions and visual readability require separate review.

## HTTP timings

Each row excludes two warm-up calls. Median uses the middle pair and p95 uses the nearest rank. Samples include HTTP and JSON parsing. Parallel calls share a local machine. Small samples describe this run only.

| Scenario | Concurrency | Passed | Median ms | P95 ms | Maximum ms |
|---|---:|---:|---:|---:|---:|
| customerLogin | 1 | 12/12 | 243.95 | 402.78 | 402.78 |
| customerLogin | 2 | 12/12 | 223.48 | 335.08 | 335.08 |
| adminLogin | 1 | 12/12 | 196.41 | 315.25 | 315.25 |
| adminLogin | 2 | 12/12 | 569.39 | 12233.03 | 12233.03 |
| bankLogin | 1 | 12/12 | 451.07 | 823.47 | 823.47 |
| bankLogin | 2 | 12/12 | 393.30 | 437.54 | 437.54 |
| agencyLogin | 1 | 12/12 | 495.48 | 679.84 | 679.84 |
| agencyLogin | 2 | 12/12 | 367.24 | 582.30 | 582.30 |
| customerInbox | 1 | 40/40 | 21.79 | 41.13 | 50.61 |
| customerInbox | 4 | 40/40 | 25.32 | 47.32 | 74.69 |
| lenderQueue | 1 | 40/40 | 23.19 | 50.21 | 70.17 |
| lenderQueue | 4 | 40/40 | 27.38 | 438.65 | 456.89 |
| bankRequests | 1 | 40/40 | 16.87 | 35.99 | 63.84 |
| bankRequests | 4 | 40/40 | 38.05 | 78.55 | 84.16 |
| adminAudit | 1 | 40/40 | 23.13 | 68.26 | 116.62 |
| adminAudit | 4 | 40/40 | 61.82 | 173.37 | 195.31 |

All 416 measured responses passed the scenario checks. The functional and browser samples are separate from these measurements.

The slowest response was 12.233 s in adminLogin at concurrency 2. All measured delays are retained. With 12 login samples per row, nearest-rank p95 equals the maximum. The captures cannot isolate the cause of a slow call. Repeat on a controlled host before drawing performance conclusions.

## Archived blockchain evidence

The [earlier Besu experiment](../results/RESULTS.md) started 2026-12-18T08:43:12.627Z. Rechecking the stored JSON yielded 12 matching originals, 36 rejected comparisons and eight verified lifecycle proofs. Each original supplied three altered comparisons. This run did not contact validators or submit transactions.

Raw files include [journey](journey.json), [HTTP samples](http.json) and [browser checks](browser.json). Rebuild this report with `python tests/validate_final.py` from the repository root.
