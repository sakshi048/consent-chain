# ConsentChain local experiment

Ledger run started 2026-12-18T08:43:12.627Z. HTTP run started 2026-12-18T09:07:35.780Z. Times use UTC.
Besu client `besu/v24.12.2/linux-x86_64/openjdk-java-21`, chain 1337, 4 validators, 3 direct peers. Contract `0x809d550fca64d94Bd9F66E60752A544199cfAC3D`.

## Ledger measurements

| Client observation | n | Median ms | P95 ms | Max ms |
|---|---:|---:|---:|---:|
| Send through one receipt | 12 | 3083.47 | 9116.89 | 9116.89 |
| Read and compare original | 12 | 139.92 | 255.25 | 255.25 |
| Read and compare modified candidate | 36 | 112.78 | 223.28 | 263.90 |

12/12 original tuples matched. 36/36 altered tuples were rejected. For each anchor the test changed the expected digest, reference and event type separately. These are paired comparisons on the same records. No block was modified.

Separately, 8/8 lifecycle proofs matched through the Spring API. The journey used three fictional applications. 6 report reads returned HTTP 403 including a bank role check and five lender retries after revocation.

## Functional request timings

HTTP response times from the functional journey, including pending registration time only until the API responds. The bank acknowledgement and ledger confirmation happen separately. Very small counts are descriptive only.

| Call | n | Median ms | P95 ms | Max ms |
|---|---:|---:|---:|---:|
| POST /applications/:ref/request | 6 | 31.93 | 206.33 | 206.33 |
| PUT /consents/:ref/approve | 2 | 39.22 | 58.48 | 58.48 |
| POST /data-requests/:ref/execute | 2 | 54.40 | 84.28 | 84.28 |
| PUT /consents/:ref/revoke | 2 | 43.55 | 73.26 | 73.26 |

The request and delivery samples include deliberate idempotent retries. The initial-mismatch fixture is excluded from all successful-run tables. Its first CREATED proof was valid on-chain but differed from the reloaded terms. The service now stores expiry at commitment precision before hashing. Previously submitted records are unchanged.

## HTTP measurements

Node v22.17.0 on loopback. Spring services used separate in-memory H2 databases. Fixed test identities, one client process and closed-loop workers. Two warm-ups per row excluded. Each duration includes response decoding. Rates divide successful calls by total batch wall time. P95 uses nearest rank. With 12 observations P95 is the maximum.

| Operation | Workers | Successes | Median ms | P95 ms | Max ms | Errors | Successes/s |
|---|---:|---:|---:|---:|---:|---:|---:|
| customerLogin | 1 | 12 | 122.40 | 149.90 | 149.90 | 0 | 7.97 |
| customerLogin | 2 | 12 | 197.76 | 264.37 | 264.37 | 0 | 9.80 |
| adminLogin | 1 | 12 | 121.16 | 148.00 | 148.00 | 0 | 8.07 |
| adminLogin | 2 | 12 | 183.57 | 355.56 | 355.56 | 0 | 9.17 |
| bankLogin | 1 | 12 | 282.75 | 459.82 | 459.82 | 0 | 3.56 |
| bankLogin | 2 | 12 | 243.59 | 700.17 | 700.17 | 0 | 5.72 |
| agencyLogin | 1 | 12 | 205.18 | 377.14 | 377.14 | 0 | 4.62 |
| agencyLogin | 2 | 12 | 161.73 | 180.57 | 180.57 | 0 | 12.41 |
| customerInbox | 1 | 40 | 6.13 | 8.61 | 9.81 | 0 | 154.75 |
| customerInbox | 4 | 40 | 11.84 | 18.38 | 19.71 | 0 | 312.36 |
| lenderQueue | 1 | 40 | 7.22 | 12.39 | 13.63 | 0 | 121.84 |
| lenderQueue | 4 | 40 | 7.08 | 9.39 | 10.13 | 0 | 526.39 |
| bankRequests | 1 | 40 | 5.45 | 10.52 | 153.17 | 0 | 106.60 |
| bankRequests | 4 | 40 | 4.77 | 6.79 | 8.19 | 0 | 749.01 |
| adminAudit | 1 | 40 | 3.48 | 6.51 | 6.61 | 0 | 255.95 |
| adminAudit | 4 | 40 | 5.86 | 8.56 | 9.27 | 0 | 635.25 |

## Paired agency queue comparison

The first version loaded related records while mapping each application. The second uses a single joined projection for borrower, request, consent and sanction, with a separate batched history collection. Both use the same authenticated scope. No cache is shared between callers.

| Run | Workers | Successes | Median ms | P95 ms | Max ms |
|---|---:|---:|---:|---:|---:|
| Original | 1 | 40 | 20.38 | 36.11 | 50.49 |
| Original | 4 | 40 | 24.79 | 288.26 | 293.78 |
| Joined | 1 | 40 | 7.22 | 12.39 | 13.63 |
| Joined | 4 | 40 | 7.08 | 9.39 | 10.13 |

The comparison uses fresh service processes, different random fixture IDs, three cases, identical request counts and one run per version. OS scheduling and warm-up can dominate tails. This comparison cannot establish causality. Both HTTP runs used the route-split frontend. HTTP timings above exclude UI and proxy costs.

## Browser observations

Headless Edge using the production build, a loopback proxy and real disposable accounts. Each case checks sign-in, role, dashboard heading, status chart and notification list. Times run from submit click to the observed heading, sampled every 250 ms. One run per viewport, shared browser cache. These are functional checks, not browser latency distributions.

| Role | Width px | Heading ms | Overflow px |
|---|---:|---:|---:|
| USER | 1366 | 951.8 | 0 |
| FIU | 1366 | 668.5 | 0 |
| FIP | 1366 | 537.3 | 0 |
| ADMIN | 1366 | 601.8 | 0 |
| USER | 390 | 580.3 | 0 |
| FIU | 390 | 551 | 0 |
| FIP | 390 | 554.1 | 0 |
| ADMIN | 390 | 564 | 0 |

## Limits

Single Windows host, local validators, synthetic data and a small queue. Results do not estimate production throughput, multi-host resilience, attack detection rates, MySQL latency or performance under high concurrency. The ledger experiment is independent of the HTTP load run. All deployment and transaction identifiers are local to this chain.

Vite 8.2.1 reported entry JavaScript of 396.79 kB before route splitting and 264.47 kB after (gzip 115.32 to 84.03 kB). These are build observations, not a before/after latency comparison. Deferred chunks still load when their routes open.
