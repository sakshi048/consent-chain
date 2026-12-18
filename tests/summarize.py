"""Regenerate the tables using only recorded, non-secret measurements."""
import json
from pathlib import Path
from statistics import median
from math import ceil

folder = Path(__file__).parent / "results"


def read(name):
    return json.loads((folder / (name + ".json")).read_text(encoding="utf8"))


def p95(values):
    return sorted(values)[ceil(.95 * len(values))-1]


def stats(values):
    return f"{len(values)} | {median(values):.2f} | {p95(values):.2f} | {max(values):.2f}"


chain = read("qbft")
samples = chain["samples"]
journey = read("journey")
http = read("http")
browser = read("browser")
valid = sum(s["valid"]["match"] for s in samples)
changed = [s[k] for s in samples for k in ("alteredHash", "alteredReference", "alteredType")]
denials = [c for c in journey["checks"] if c["route"].endswith("/result") and c["status"] == 403]
proofs = journey["proofs"]
lines = [
    "# ConsentChain local experiment",
    "",
    f"Ledger run started {chain['startedAt']}. HTTP run started {http['startedAt']}. Times use UTC.",
    f"Besu client `{chain['client']}`, chain {chain['chainId']}, {chain['validators']} validators, {chain['peers']} direct peers. Contract `{chain['address']}`.",
    "",
    "## Ledger measurements",
    "",
    "| Client observation | n | Median ms | P95 ms | Max ms |",
    "|---|---:|---:|---:|---:|",
    f"| Send through one receipt | {stats([s['confirmationMs'] for s in samples])} |",
    f"| Read and compare original | {stats([s['valid']['ms'] for s in samples])} |",
    f"| Read and compare modified candidate | {stats([x['ms'] for x in changed])} |",
    "",
    f"{valid}/{len(samples)} original tuples matched. {sum(not x['match'] for x in changed)}/{len(changed)} altered tuples were rejected. For each anchor the test changed the expected digest, reference and event type separately. These are paired comparisons on the same records. No block was modified.",
    "",
    f"Separately, {sum(p['verified'] and p['termsMatch'] for p in proofs)}/{len(proofs)} lifecycle proofs matched through the Spring API. The journey used three fictional applications. {len(denials)} report reads returned HTTP 403 including a bank role check and five lender retries after revocation.",
    "",
    "## Functional request timings",
    "",
    "HTTP response times from the functional journey, including pending registration time only until the API responds. The bank acknowledgement and ledger confirmation happen separately. Very small counts are descriptive only.",
    "",
    "| Call | n | Median ms | P95 ms | Max ms |",
    "|---|---:|---:|---:|---:|",
]
for method, suffix in [("POST","/applications/:ref/request"),("PUT","/consents/:ref/approve"),
                       ("POST","/data-requests/:ref/execute"),("PUT","/consents/:ref/revoke")]:
    times=[row["ms"] for row in journey["checks"] if row["method"] == method
           and row["route"].endswith(suffix) and row["status"] == 200]
    if times:
        lines.append(f"| {method} {suffix} | {stats(times)} |")
lines.extend(["",
    "The request and delivery samples include deliberate idempotent retries. The initial-mismatch fixture is excluded from all successful-run tables. Its first CREATED proof was valid on-chain but differed from the reloaded terms. The service now stores expiry at commitment precision before hashing. Previously submitted records are unchanged.",
    "",
    "## HTTP measurements",
    "",
    f"Node {http['runtime']} on loopback. Spring services used separate in-memory H2 databases. Fixed test identities, one client process and closed-loop workers. Two warm-ups per row excluded. Each duration includes response decoding. Rates divide successful calls by total batch wall time. P95 uses nearest rank. With 12 observations P95 is the maximum.",
    "",
    "| Operation | Workers | Successes | Median ms | P95 ms | Max ms | Errors | Successes/s |",
    "|---|---:|---:|---:|---:|---:|---:|---:|"
])
for batch in http["samples"]:
    ok = [entry["ms"] for entry in batch["latencies"] if entry["status"] == 200]
    errors = len(batch["latencies"])-len(ok)
    result = stats(ok) if ok else "0 | — | — | —"
    lines.append(f"| {batch['name']} | {batch['concurrency']} | {result} | {errors} | {1000*len(ok)/batch['elapsedMs']:.2f} |")
before = read("before-http")
lines.extend(["", "## Paired agency queue comparison", "",
    "The first version loaded related records while mapping each application. The second uses a single joined projection for borrower, request, consent and sanction, with a separate batched history collection. Both use the same authenticated scope. No cache is shared between callers.",
    "",
    "| Run | Workers | Successes | Median ms | P95 ms | Max ms |",
    "|---|---:|---:|---:|---:|---:|"])
for label, data in [("Original", before), ("Joined", http)]:
    for batch in data["samples"]:
        if batch["name"] == "lenderQueue":
            ok = [entry["ms"] for entry in batch["latencies"] if entry["status"] == 200]
            lines.append(f"| {label} | {batch['concurrency']} | {stats(ok)} |")
lines.extend(["", "The comparison uses fresh service processes, different random fixture IDs, three cases, identical request counts and one run per version. OS scheduling and warm-up can dominate tails. This comparison cannot establish causality. Both HTTP runs used the route-split frontend. HTTP timings above exclude UI and proxy costs.",
    "", "## Browser observations", "",
    "Headless Edge using the production build, a loopback proxy and real disposable accounts. Each case checks sign-in, role, dashboard heading, status chart and notification list. Times run from submit click to the observed heading, sampled every 250 ms. One run per viewport, shared browser cache. These are functional checks, not browser latency distributions.",
    "", "| Role | Width px | Heading ms | Overflow px |", "|---|---:|---:|---:|"])
for case in browser:
    lines.append(f"| {case['role']} | {case['width']} | {case['shellMs']} | {case['overflow']} |")
lines.extend(["", "## Limits", "",
    "Single Windows host, local validators, synthetic data and a small queue. Results do not estimate production throughput, multi-host resilience, attack detection rates, MySQL latency or performance under high concurrency. The ledger experiment is independent of the HTTP load run. All deployment and transaction identifiers are local to this chain.",
    "",
    "Vite 8.2.1 reported entry JavaScript of 396.79 kB before route splitting and 264.47 kB after (gzip 115.32 to 84.03 kB). These are build observations, not a before/after latency comparison. Deferred chunks still load when their routes open."])
(folder/"RESULTS.md").write_text("\n".join(lines)+"\n",encoding="utf8")
print("\n".join(line for line in lines if line.startswith("| ") and "Role" not in line))
