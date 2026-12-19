"""Validate captured evidence and rebuild the local results table."""
from collections import Counter
from datetime import datetime
import json
from math import ceil, isfinite
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "validation"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(folder, name):
    return json.loads((folder / (name + ".json")).read_text(encoding="utf-8"))


def main():
    ledger = read(ROOT / "results", "qbft")
    proofs = read(ROOT / "results", "journey")["proofs"]
    anchors = ledger["samples"]
    require(ledger["validators"] == 4 and len(anchors) == len({a["tx"] for a in anchors}) == 12,
            "Expected 12 unique historical anchors")
    require(all(a["valid"]["match"] is True for a in anchors), "Original commitment mismatch")
    for field in ("alteredHash", "alteredReference", "alteredType"):
        require(all(a[field]["match"] is False for a in anchors), "Altered tuple accepted")
    require(len(proofs) == len({p["hash"] for p in proofs}) == 8 and
            all(p["verified"] is True and p["termsMatch"] is True for p in proofs),
            "Unexpected historical lifecycle verification")

    journey = read(OUT, "journey")
    http = read(OUT, "http")
    browser = read(OUT, "browser")
    require(journey["startedAt"] == http["journeyStartedAt"] and
            all(b["journeyStartedAt"] == journey["startedAt"] for b in browser), "Mixed runs")
    checks = journey["checks"]
    require(journey["ledger"] is False and not journey["proofs"] and
            journey["monthlyTransactions"] == [3] * 7, "Unexpected data scope or ledger mode")
    require(datetime.fromisoformat(journey["finishedAt"].replace("Z", "+00:00")) <=
            datetime.fromisoformat(http["startedAt"].replace("Z", "+00:00")), "Run order mismatch")
    require(all(c["status"] in c["expected"] for c in checks), "Unexpected journey response")
    blocked = Counter(c["route"] for c in checks if c["status"] == 403)
    require(all(blocked["/aa/data/" + s] == 1 for s in ("account", "transactions", "loans")),
            "Missing legacy route rejection")
    require(sum(n for path, n in blocked.items() if path.endswith("/result")) == 6,
            "Missing role or revocation rejection")
    require(len(browser) == 8 and {(b["role"], b["width"]) for b in browser} ==
            {(r, w) for r in ("ADMIN", "USER", "FIP", "FIU") for w in (390, 1366)}, "Missing browser case")
    expected_views = {"USER": 7, "FIU": 9, "FIP": 3, "ADMIN": 9}
    for b in browser:
        views = b["views"]
        require(len(views) == len({v["name"] for v in views}) == expected_views[b["role"]] and
                b["overflow"] == 0 and all(v["overflow"] == 0 for v in views), "Browser layout failure")

    lines = ["# Four-role validation", "",
             f"Started {journey['startedAt']} UTC on loopback. Both Spring services used fresh H2 databases. "
             f"Node {http['runtime']} drove the workload with the blockchain disabled.", "",
             f"- {len(checks)} HTTP journey responses matched expected statuses, including negative tests and polling.",
             "- Three direct reads returned 403. Six report reads returned 403, including five lender retries after revocation.",
             "- The transaction-only grant delivered three rows per month for June through December 2026. "
             "The bank fixture contained 84 rows across four accounts and three fictional customers.",
             "- Edge rendered 56 view checks across 390 and 1366 CSS pixels with zero document overflow. "
             "Internal scroll regions and visual readability require separate review.", "",
             "## HTTP timings", "",
             "Each row excludes two warm-up calls. Median uses the middle pair and p95 uses the nearest rank. "
             "Samples include HTTP and JSON parsing. Parallel calls share a local machine. "
             "Small samples describe this run only.", "",
             "| Scenario | Concurrency | Passed | Median ms | P95 ms | Maximum ms |",
             "|---|---:|---:|---:|---:|---:|"]
    expected = {(name, c) for name in ("customerLogin", "adminLogin", "bankLogin", "agencyLogin",
                "customerInbox", "lenderQueue", "bankRequests", "adminAudit")
                for c in (1, 2 if name.endswith("Login") else 4)}
    total = 0
    for sample in http["samples"]:
        name, c = sample["name"], sample["concurrency"]
        expected.remove((name, c))
        rows = sample["latencies"]
        values = sorted(r["ms"] for r in rows)
        n = len(values)
        require(n == (12 if name.endswith("Login") else 40) and
                all(r["status"] == 200 and isfinite(r["ms"]) and r["ms"] > 0 for r in rows),
                "Failed or incomplete benchmark")
        total += n
        lines.append(f"| {name} | {c} | {n}/{n} | {median(values):.2f} | "
                     f"{values[ceil(n * .95)-1]:.2f} | {values[-1]:.2f} |")
    require(not expected and total == 416, "Incomplete workload")
    slowest = max(http["samples"], key=lambda group: max(r["ms"] for r in group["latencies"]))
    peak = max(r["ms"] for r in slowest["latencies"])
    lines += ["", f"All {total} measured responses passed the scenario checks. "
              "The functional and browser samples are separate from these measurements.", "",
              f"The slowest response was {peak/1000:.3f} s in {slowest['name']} at concurrency "
              f"{slowest['concurrency']}. All measured delays are retained. With 12 login samples per row, "
              "nearest-rank p95 equals the maximum. The captures cannot isolate the cause of a slow call. "
              "Repeat on a controlled host before drawing performance conclusions.", "",
              "## Archived blockchain evidence", "",
              f"The [earlier Besu experiment](../results/RESULTS.md) started {ledger['startedAt']}. "
              "Rechecking the stored JSON yielded 12 matching originals, 36 rejected comparisons "
              "and eight verified lifecycle proofs. Each original supplied three altered comparisons. "
              "This run did not contact validators or submit transactions.", "",
              "Raw files include [journey](journey.json), [HTTP samples](http.json) and [browser checks](browser.json). "
              "Rebuild this report with `python tests/validate_final.py` from the repository root.", ""]
    (OUT / "RESULTS.md").write_text(chr(10).join(lines), encoding="utf-8")
    print("PASS", len(checks), "journey calls,", total, "samples, 56 views and archived ledger checks")


if __name__ == "__main__":
    main()
