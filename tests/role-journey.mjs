// Run only against disposable loopback services with a fictional bank fixture.
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

export async function runJourney({ aa, bank, internal, password, pan, bankUser, admin, live = false, after }) {
    for (const url of [aa, bank]) assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const offline = process.env.TEST_FINAL === "true";
    const observations = { ledger: live, startedAt: new Date().toISOString(), proofs: [], checks: [] };
    const save = () => {
        if (live || offline) writeFileSync(offline ? "tests/validation/journey.json" : "tests/results/journey.json", JSON.stringify(observations, null, 2) + "\n");
    };
    const id = randomUUID().slice(0, 8);
    const user = "owner" + id;
    async function request(url, method = "GET", token, body, expected = [200], extra = {}) {
        const before = performance.now();
        const response = await fetch(url, {
            method, redirect: "manual", signal: AbortSignal.timeout(90000),
            headers: { ...(token ? { Authorization: "Bearer " + token } : {}),
                ...(body && !(body instanceof URLSearchParams) ? { "Content-Type": "application/json" } : {}), ...extra },
            body: body instanceof URLSearchParams ? body : JSON.stringify(body)
        });
        const raw = await response.text();
        const route = new URL(url).pathname.split("/").map(segment =>
            segment.length > 24 || /^(LA-|REQ-|CONSENT-)/i.test(segment) ? ":ref" : segment).join("/");
        observations.checks.push({ method, route, status:response.status, expected, ms:+(performance.now()-before).toFixed(3) });
        assert.ok(expected.includes(response.status), method + " " + new URL(url).pathname + " HTTP " + response.status);
        if (response.status >= 300 && response.status < 400) return new URL(response.headers.get("location"));
        try { return JSON.parse(raw); } catch { return raw; }
    }
    async function until(read, check, label) {
        for (let i = 0; i < 80; i++) {
            const value = await read();
            if (check(value)) return value;
            await delay(500);
        }
        throw Error("Timed out waiting for " + label);
    }
    const login = async username => (await request(aa + "/aa/auth/login", "POST", null, {username,password})).accessToken;
    const register = async (username, panNumber) => {
        await request(aa + "/aa/auth/register","POST",null,{username,password,panNumber,
            name:"Fictional user",email:username+"@example.invalid",mobile:"9000000000"});
        return login(username);
    };
    const owner = await register(user,pan);
    const other = await register("other"+id,"ZZZZZ1111Z");
    const operator = await login(admin);
    const institution = async (role,institutionId) => {
        const body = {role,institutionId,username:role+id,password};
        await request(bank+"/auth/register","POST",null,body,[401]);
        await request(bank+"/auth/register","POST",null,body,[200],{"X-Internal-Service-Token":internal});
        return (await request(bank+"/auth/login","POST",null,body)).accessToken;
    };
    const lender = await institution("FIU","BAJAJ");
    const provider = await institution("FIP","HDFC");
    await request(aa+"/aa/admin/users","GET",lender,undefined,[403]);
    console.log("PASS customer, admin and institution authentication");
    const start = new URL((await request(aa+"/aa/accounts/authorization/start","POST",owner)).authorizationUrl);
    assert.equal(start.origin,bank);
    await request(start);
    const state=start.searchParams.get("state");
    const form = await request(bank+"/bank/authorization/verify","POST",null,
        new URLSearchParams({username:bankUser,password,state,redirectUri:start.searchParams.get("redirectUri")}));
    const selection = new URLSearchParams();
    for (const key of ["sessionId","accountId"]) {
        const value = form.match(new RegExp("name='"+key+"' value='([^']+)'"))?.[1];
        assert.ok(value, "Missing bank field " + key);
        selection.set(key,value);
    }
    const callback = await request(bank+"/bank/authorization/select","POST",null,selection,[302,303]);
    const grant={state,code:callback.searchParams.get("code")};
    const exchange=aa+"/aa/accounts/authorization/exchange";
    const linked=await request(exchange,"POST",owner,grant);
    assert.ok(linked.id && linked.accountNumberLastFour && !linked.accountNumber);
    await request(exchange,"POST",owner,grant,[401]);
    const accounts=await request(aa+"/aa/admin/accounts","GET",operator);
    assert.ok(accounts.some(a=>a.id===linked.id));
    assert.ok(!/customerPan|panNumber|bankCustomerId|"accountNumber"/.test(JSON.stringify(accounts)));
    console.log("PASS bank-hosted linking, replay prevention and admin masking");
    const base=aa+"/aa/data-requests";
    const create=async (suffix, terms)=>{
        const queue=aa+"/aa/applications";
        const draft=await request(queue,"POST",owner,{fiuId:"BAJAJ",loanType:"Personal",amount:45000,
            tenureMonths:12,monthlyIncome:30000,employment:"Salaried",purpose:"Fictional loan "+suffix});
        const application=queue+"/"+draft.reference;
        await request(application+"/submit","POST",other,{revision:draft.terms.revision},[403]);
        const submitted=await request(application+"/submit","POST",owner,{revision:draft.terms.revision});
        await request(application+"/review","POST",lender,{revision:submitted.terms.revision});
        const body=terms ?? {purpose:"Fictional underwriting",dataScopes:["ACCOUNT"],fromDate:"2025-01-01",toDate:"2025-01-31"};
        await request(base,"POST",lender,{...body,customerPan:pan},[409]);
        const row=await request(application+"/request","POST",lender,body);
        assert.equal(row.status,"PENDING_CONSENT");
        assert.equal((await request(application+"/request","POST",lender,body)).consentId,row.consentId);
        return row;
    };
    async function verifyChain(consentId, expected) {
        const endpoint = aa + "/aa/consents/" + consentId + "/blockchain-audit";
        await request(endpoint, "GET", other, undefined, [403]);
        const proofs = await until(() => request(endpoint,"GET",owner), rows =>
            expected.every(event => rows.some(r => r.eventType === event && r.status === "SUBMITTED")), "Besu confirmation");
        assert.deepEqual(proofs.map(r => r.eventType).sort(), [...expected].sort());
        for (const r of proofs) {
            observations.proofs.push({ event: r.eventType, hash:r.transactionHash, verified:r.verifiedOnChain,
                termsMatch:r.currentTermsMatch, attempts:r.attempts });
            save();
            assert.equal(r.verifiedOnChain,true);
            assert.equal(r.currentTermsMatch,true);
        }
    }
    const row=await create("A");
    const consent=aa+"/aa/consents/"+row.consentId;
    const item=base+"/"+row.requestId;
    const execute=item+"/execute?accountId="+linked.id;
    const activity=()=>request(consent+"/activity","GET",owner);
    await request(consent+"/activity","GET",other,undefined,[403]);
    await request(consent+"/approve","PUT",lender,undefined,[403]);
    await request(item,"GET",provider,undefined,[403]);
    await request(item+"/result","GET",lender,undefined,[409]);
    await request(execute,"POST",owner,undefined,[400]);
    await request(consent+"/approve?accountId="+linked.id,"PUT",owner);
    await until(activity,x=>x.registration==="SUCCEEDED","bank registration");
    assert.equal((await request(item,"GET",provider)).status,"CONSENT_APPROVED");
    assert.ok(!(await request(consent,"GET",provider)).user);
    await request(execute,"POST",other,undefined,[403]);
    await request(execute,"POST",owner,undefined,[400]);
    await request(item+"/bank-review","POST",lender,{decision:"VERIFIED"},[403]);
    await request(item+"/bank-review","POST",provider,{decision:"HOLD"});
    for (const scope of ["account", "transactions", "loans"]) {
        await request(aa+"/aa/data/"+scope+"?accountNumber=demo&consentId="+row.consentId,"POST",owner,undefined,[403]);
    }
    await request(execute,"POST",owner,undefined,[400]);
    await request(item+"/bank-review","POST",provider,{decision:"VERIFIED",previous:"HOLD"});
    console.log("PASS request idempotency, owner approval and FIP visibility");
    await request(execute,"POST",owner);
    await request(execute,"POST",owner);
    await request(item+"/result","GET",provider,undefined,[403]);
    const result=await request(item+"/result","GET",lender);
    const data=typeof result.responseData==="string"?JSON.parse(result.responseData):result.responseData;
    assert.ok(data.account && !data.transactions && !data.loans && !result.customerPan);
    const queueUrl=aa+"/aa/applications";
    const currentLoan=async token=>(await request(queueUrl,"GET",token)).applications.find(a=>a.requestId===row.requestId);
    const loan=await currentLoan(lender);
    const caseUrl=queueUrl+"/"+loan.reference;
    const step=(action,token,revision,note,codes)=>request(caseUrl+"/"+action,"POST",token,{revision,note,...(action==="approve"?{annualRate:10.5}:{})},codes);
    const review=await step("review-report",lender,loan.terms.revision);
    const question=await step("ask",lender,review.terms.revision,"Confirm employment");
    assert.equal((await currentLoan(owner)).status,"NEEDS_INFO");
    await step("approve",lender,question.terms.revision,"Too early",[409]);
    const reply=await step("reply",owner,question.terms.revision,"Salaried");
    const approved=await step("approve",lender,reply.terms.revision,"Approved as requested");
    assert.equal((await currentLoan(owner)).status,"APPROVED");
    assert.equal((await currentLoan(owner)).sanction.pricing.annualRate,10.5);
    await step("decline",lender,approved.terms.revision,"Overwrite",[409]);
    await step("accept-offer",lender,approved.terms.revision,null,[403]);
    const accepted=await step("accept-offer",owner,approved.terms.revision);
    await step("disburse",owner,accepted.terms.revision,null,[403]);
    const released=await step("disburse",lender,accepted.terms.revision);
    await step("disburse",lender,released.terms.revision,null,[409]);
    const schedule=await request(caseUrl+"/schedule","GET",owner);
    assert.equal(schedule.length,12);
    assert.equal(schedule.at(-1).balance,0);
    await request(caseUrl+"/schedule","GET",other,undefined,[403]);
    const inbox=aa+"/aa/notifications";
    assert.ok((await request(inbox,"GET",owner)).some(n=>n.reference===loan.reference && n.status==="DISBURSED"));
    assert.ok(!(await request(inbox,"GET",other)).some(n=>n.reference===loan.reference));
    console.log("PASS verified release, loan offer, simulated disbursement, schedule and inbox isolation");
    await request(consent+"/revoke","PUT",owner);
    const history=await until(activity,x=>x.revocation==="SUCCEEDED","bank revocation");
    const actions=history.events.map(e=>e.action);
    assert.deepEqual(actions,["CONSENT_CREATED","APPROVAL_REQUESTED","CONSENT_APPROVED","DELIVERY_REQUESTED",
        "DATA_DELIVERED","CONSENT_REVOKED","REVOCATION_CONFIRMED"]);
    assert.equal((await request(item,"GET",lender)).status,"DATA_RECEIVED");
    assert.equal((await request(consent,"GET",owner)).status,"REVOKED");
    await request(item+"/result","GET",lender,undefined,[403]);
    assert.ok((await activity()).events.some(e=>e.action==="REPORT_ACCESS_DENIED"));
    if (live) await verifyChain(row.consentId, ["CREATED","APPROVED","REVOKED"]);
    else assert.equal((await request(consent+"/blockchain-audit","GET",owner)).length,0);
    console.log("PASS scoped delivery, duplicate prevention, revocation and retained history");
    const rejected=await create("B");
    await request(aa+"/aa/consents/"+rejected.consentId+"/reject","PUT",owner);
    assert.equal((await request(base+"/"+rejected.requestId,"GET",lender)).status,"REJECTED");
    const revoked=await create("C");
    const c=aa+"/aa/consents/"+revoked.consentId;
    await request(c+"/approve?accountId="+linked.id,"PUT",owner);
    await until(()=>request(c,"GET",owner),x=>x.status==="ACTIVE","second approval");
    await request(c+"/revoke","PUT",owner);
    await request(base+"/"+revoked.requestId+"/execute?accountId="+linked.id,"POST",owner,undefined,[400]);
    assert.equal((await request(base+"/"+revoked.requestId,"GET",lender)).status,"REVOKED");
    assert.ok((await request(aa+"/aa/admin/workflows","GET",operator)).some(r=>r.requestId===row.requestId));
    console.log("PASS rejection, blocked future sharing and admin tracking");
    if (live) {
        await verifyChain(rejected.consentId,["CREATED","REJECTED"]);
        await verifyChain(revoked.consentId,["CREATED","APPROVED","REVOKED"]);
        assert.equal(new Set(observations.proofs.map(r => r.hash)).size,8);
        console.log("PASS eight distinct Besu lifecycle proofs");
    }
    await request(caseUrl+"/schedule","GET",provider,undefined,[403]);
    await request(caseUrl+"/schedule","GET",operator,undefined,[403]);
    await request(item+"/bank-review","POST",provider,{decision:"HOLD",previous:"VERIFIED"},[409]);
    await request(item+"/bank-review","POST",owner,{decision:"VERIFIED"},[403]);
    const visible = await request(aa+"/aa/admin/audit-logs","GET",operator);
    assert.ok(visible.some(r => r.action === "REPORT_ACCESS_DENIED"));
    for (let n=0;n<4;n++) await request(item+"/result","GET",lender,undefined,[403]);
    const preview = offline ? {RUN_STARTED:observations.startedAt} : {};
    if (offline) {
        const scoped = await create("D", {purpose:"Income verification", dataScopes:["TRANSACTIONS"],
            fromDate:"2026-06-01", toDate:"2026-12-14"});
        const grantUrl = aa+"/aa/consents/"+scoped.consentId;
        const delivery = base+"/"+scoped.requestId;
        await request(grantUrl+"/approve?accountId="+linked.id,"PUT",owner);
        await until(()=>request(grantUrl,"GET",owner), x=>x.status==="ACTIVE","transaction consent");
        await request(delivery+"/bank-review","POST",provider,{decision:"VERIFIED"});
        await request(delivery+"/execute?accountId="+linked.id,"POST",owner);
        const parse = v => typeof v === "string" ? JSON.parse(v) : v;
        const report = parse((await request(delivery+"/result","GET",lender)).responseData);
        assert.ok(!report.account && !report.loans && !report.accountNumber);
        const tx = parse(report.transactions).transactions;
        assert.equal(tx.length, 21);
        assert.equal(new Set(tx.map(t=>t.accountId)).size,1);
        const months = Array.from({length:7}, (_,i)=>tx.filter(t=>t.txnDate.startsWith("2026-"+String(i+6).padStart(2,"0"))).length);
        assert.deepEqual(months, [3,3,3,3,3,3,3]);
        observations.monthlyTransactions = months;
        preview.REQUEST = scoped.requestId;
        preview.BLOCKED = row.requestId;
        const app = await request(queueUrl,"POST",owner,{fiuId:"BAJAJ",loanType:"Personal",amount:55000,
            tenureMonths:12,monthlyIncome:35000,employment:"Salaried",purpose:"Fictional preview"});
        const url = queueUrl + "/" + app.reference;
        const submitted = await request(url+"/submit","POST",owner,{revision:app.terms.revision});
        await request(url+"/review","POST",lender,{revision:submitted.terms.revision});
        preview.APPLICATION = app.reference;
        console.log("PASS transaction-only report for one selected account across seven months");
    }
    observations.finishedAt = new Date().toISOString();
    save();
    if (after) await after({ preview, owner, lender, provider, operator, user, id, aa, bank, admin, password });
    return {user,id};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    if (process.argv[2] !== "--disposable") throw Error("Requires a disposable fixture. See tests/README.md.");
    const { AA_TEST_URL: aa, BANK_TEST_URL: bank, BANK_SERVICE_AUTH_TOKEN: internal,
        TEST_PASSWORD: password, TEST_PAN: pan, TEST_BANK_USER: bankUser, TEST_ADMIN: admin } = process.env;
    if (![aa, bank, internal, password, pan, bankUser, admin].every(Boolean)) {
        throw Error("Missing test configuration. See tests/README.md.");
    }
    const after = process.argv.includes("--measure") ? (await import("./measure.mjs")).measure : undefined;
    await runJourney({ aa, bank, internal, password, pan, bankUser, admin, after, live: process.env.TEST_BESU === "true" });
}
