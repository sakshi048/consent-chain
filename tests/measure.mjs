import { writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";

export async function measure({ preview, owner, lender, provider, operator, user, id, aa, bank, admin, password }) {
    const run = { journeyStartedAt:preview?.RUN_STARTED, startedAt: new Date().toISOString(), runtime: process.version, database: "H2", samples: [] };
    const save = () => writeFileSync(process.env.TEST_FINAL === "true" ? "tests/validation/http.json" : "tests/results/http.json", JSON.stringify(run, null, 2) + "\n");
    const login = (url, body, role) => async () => {
        const response = await fetch(url + "/auth/login", { method: "POST", signal: AbortSignal.timeout(60000),
            headers: { "Content-Type":"application/json" }, body: JSON.stringify({...body, password}) });
        const data = await response.json();
        return response.ok && data.role === role && data.accessToken ? 200 : -response.status;
    };
    const read = (route, token) => async () => {
        const response = await fetch(aa + "/aa/" + route, { headers:{Authorization:"Bearer " + token},
            signal: AbortSignal.timeout(30000) });
        const data = await response.json();
        return response.ok && (Array.isArray(data) || Array.isArray(data.applications)) ? 200 : -response.status;
    };
    const scenarios = {
        customerLogin: login(aa+"/aa",{username:user},"USER"),
        adminLogin: login(aa+"/aa",{username:admin},"ADMIN"),
        bankLogin: login(bank,{institutionId:"HDFC",username:"FIP"+id},"FIP"),
        agencyLogin: login(bank,{institutionId:"BAJAJ",username:"FIU"+id},"FIU"),
        customerInbox: read("notifications",owner),
        lenderQueue: read("applications",lender),
        bankRequests: read("data-requests",provider),
        adminAudit: read("admin/audit-logs",operator)
    };
    for (const [name, send] of Object.entries(scenarios)) {
        const isLogin = name.endsWith("Login");
        for (const concurrency of isLogin ? [1, 2] : [1, 4]) {
            const n = isLogin ? 12 : 40;
            for (let i=0;i<2;i++) assert.equal(await send(),200);
            const latencies = [];
            const start = performance.now();
            let next = 0;
            await Promise.all(Array.from({ length:concurrency }, async () => {
                while (next++ < n) {
                    const before = performance.now();
                    let status;
                    try { status = await send(); } catch (e) { status = e.name; }
                    latencies.push({ ms:+(performance.now()-before).toFixed(3),status });
                }
            }));
            const elapsedMs = performance.now()-start;
            run.samples.push({ name, concurrency, elapsedMs, latencies });
            save();
            console.log(name, concurrency, latencies.filter(r=>r.status===200).length, "/", n);
        }
    }
    if (process.env.TEST_UI === "true") {
        const result = spawnSync(process.execPath,["../tests/check-portals.mjs"], {
            cwd:"frontend", stdio:"inherit", env:{...Object.fromEntries(Object.entries(process.env).filter(([key]) =>
                !key.startsWith("BANK_") && !key.startsWith("AA_") && !key.startsWith("FIP_") && !key.startsWith("FIU_"))),
                ...preview, DEMO_CUSTOMER:user, DEMO_SUFFIX:id}
        });
        assert.equal(result.status,0,"Portal checks failed");
    }
}
