// Only disposable.py creates this local-only test environment.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const { AA_TEST_URL: aa, BANK_TEST_URL: bank, BANK_SERVICE_AUTH_TOKEN: internal } = process.env;
const password = process.env.TEST_PASSWORD;
assert.ok(password);
assert.equal(process.argv[2], "--disposable");
assert.equal(process.env.TEST_PORTFOLIO, "true");
assert.equal(aa, "http://127.0.0.1:18082");
assert.equal(bank, "http://127.0.0.1:18081");

async function call(url, token, body, method = body ? "POST" : "GET", status = 200, service = false) {
    const form = body instanceof URLSearchParams;
    const response = await fetch(url, {
        method, redirect:"manual", signal: AbortSignal.timeout(60000),
        headers: {
            ...(form ? {} : {"Content-Type":"application/json"}),
            ...(token ? {Authorization:"Bearer "+token} : {}),
            ...(service ? {"X-Internal-Service-Token":internal} : {})
        },
        body: form ? body : JSON.stringify(body)
    });
    assert.equal(response.status,status,method+" "+new URL(url).pathname+" HTTP "+response.status);
    if (status === 302) return new URL(response.headers.get("location"));
    const text = await response.text();
    try { return JSON.parse(text); } catch { return text; }
}

async function link(token, username, index) {
    const url = new URL((await call(aa+"/aa/accounts/authorization/start",token,{})).authorizationUrl);
    assert.equal(url.origin,bank);
    const state = url.searchParams.get("state");
    const page = await call(bank+"/bank/authorization/verify", null, new URLSearchParams({
        username, password, state, redirectUri:url.searchParams.get("redirectUri")
    }));
    const sessionId = page.match(/name='sessionId' value='([^']+)'/)[1];
    const accountId = [...page.matchAll(/name='accountId' value='([^']+)'/g)].map(m=>m[1]);
    assert.ok(accountId.includes(String(index)));
    const cb = await call(bank+"/bank/authorization/select",null,
        new URLSearchParams({sessionId,accountId:String(index)}),"POST",302);
    return call(aa+"/aa/accounts/authorization/exchange",token,{state,code:cb.searchParams.get("code")});
}

const institutions = {};
for (const institutionId of ["BAJAJ","HDFC","SBI","ICICI"]) {
    const role = institutionId === "BAJAJ" ? "FIU" : "FIP";
    const body = {role,institutionId,username:(institutionId+"."+role).toLowerCase(),
        password};
    await call(bank+"/auth/register",null,body,"POST",200,true);
    institutions[institutionId] = (await call(bank+"/auth/login",null,body)).accessToken;
}
const lender = institutions.BAJAJ;
const applications = aa+"/aa/applications";
const customers = [
    ["Ramlal Patil","ABCPL1234D",1,"4567","HDFC","Business",180000,24,45000,
        "Install drip irrigation for the next crop cycle","Farm equipment and irrigation finance","CLOSED"],
    ["Vikram Deshmukh","CQRTV9012F",4,"6644","ICICI","Business",250000,36,25000,
        "Expand grocery distribution and delivery routes","Grocery distribution working capital","DEFAULTED"],
    ["Anita Sharma","BXYPS5678E",3,"4568","HDFC","Vehicle",420000,48,85000,
        "Purchase a car for commuting to work","First vehicle loan assessment",null]
];
const refs=[];
const parse = value => typeof value === "string" ? JSON.parse(value) : value;
for (const [name,panNumber,id,suffix,fip,loanType,amount,tenureMonths,monthlyIncome,purpose,reason,status] of customers) {
    const bankUser = name.toLowerCase().replace(" ",".");
    const login = {username:"aa."+bankUser.split(".")[0],password};
    await call(aa+"/aa/auth/register",null,{...login,name,panNumber,email:login.username+"@example.invalid",mobile:"987654321"+id});
    const owner = (await call(aa+"/aa/auth/login",null,login)).accessToken;
    const linked = await link(owner,bankUser,id);
    assert.equal(linked.accountNumberLastFour,suffix);
    if (id===1) assert.equal((await link(owner,bankUser,2)).accountNumberLastFour,"8877");
    const draft = await call(applications,owner,{fiuId:"BAJAJ",loanType,amount,tenureMonths,monthlyIncome,
        employment:id===3 ? "Salaried" : "Self-employed",purpose});
    const item = applications+"/"+draft.reference;
    const submitted = await call(item+"/submit",owner,{revision:draft.terms.revision});
    await call(item+"/review",lender,{revision:submitted.terms.revision});
    const row = await call(item+"/request",lender,{purpose:reason,dataScopes:["ACCOUNT","TRANSACTIONS","LOANS"],
        fromDate:"2026-06-19",toDate:"2026-12-19"});
    const consent = aa+"/aa/consents/"+row.consentId;
    await call(consent+"/approve?accountId="+linked.id,owner,undefined,"PUT");
    let state;
    for (let i=0;i<80;i++) {
        state = (await call(consent,owner)).status;
        if (state === "ACTIVE") break;
        await wait(500);
    }
    assert.equal(state,"ACTIVE");
    const request = aa+"/aa/data-requests/"+row.requestId;
    await call(request+"/bank-review",institutions[fip],{decision:"VERIFIED"});
    await call(request+"/execute?accountId="+linked.id,owner,{});
    const data = parse((await call(request+"/result",lender)).responseData);
    assert.ok(parse(data.account).accountNumber.endsWith(suffix));
    const tx = parse(data.transactions).transactions;
    assert.equal(tx.length,18);
    assert.ok(tx.every(t=>t.accountId===id));
    for (let m=6;m<12;m++) {
        const start="2026-"+String(m).padStart(2,"0")+"-19";
        const end="2026-"+String(m+1).padStart(2,"0")+(m===11 ? "-19" : "-18");
        assert.equal(tx.filter(t=>t.txnDate>=start && t.txnDate<=end).length,3);
    }
    assert.deepEqual(parse(data.loans).loans.map(l=>l.status),status ? [status] : []);
    if (id===1) {
        const current = (await call(applications,lender)).applications.find(app=>app.reference===draft.reference);
        const review = await call(item+"/review-report",lender,{revision:current.terms.revision});
        const offer = await call(item+"/approve",lender,{revision:review.terms.revision,annualRate:10.5,
            note:"Irrigation equipment finance approved for the requested term."});
        assert.equal(offer.status,"APPROVED");
    }
    if (id===4) {
        capture([["FIU",0,"BAJAJ","bajaj.fiu","/fiu/dashboard",[
            ["before-revocation","/fiu/requests/"+row.requestId+"/data",".report-ledger tbody tr",1700]
        ]]]);
        await call(consent+"/revoke",owner,undefined,"PUT");
        await call(request+"/result",lender,undefined,"GET",403);
    }
    refs.push({reference:draft.reference,id:row.requestId});
    console.log("PASS",name,tx.length,status || "NO PRIOR LOANS");
}
const cases = [
    ["USER",1,null,"aa.ramlal","/aa/dashboard",[
        ["customer","/aa/dashboard",".cc-overview"],
        ["offer","/aa/dashboard?case="+refs[0].reference+"#applications",".sanction-letter",1500]]],
    ["FIP",0,"HDFC","hdfc.fip","/fip/dashboard",[["bank","/fip/dashboard",".bank-preview"]]],
    ["FIU",0,"BAJAJ","bajaj.fiu","/fiu/dashboard",[
        ["lender","/fiu/dashboard",".fiu-recent-row",730],
        ["applications","/fiu/applications",".loan-row",760],
        ["report","/fiu/requests/"+refs[0].id+"/data",".report-ledger tbody tr",1690],
        ["blocked","/fiu/requests/"+refs[1].id+"/data",".report-alert",780],
        ["first-loan","/fiu/requests/"+refs[2].id+"/data",".report-ledger tbody tr",1650]]],
    ["ADMIN",2,null,"admin","/admin",[["admin","/admin",".admin-workspace[data-overview=true] .admin-page-heading button:enabled",900]]]
];
capture(cases);

function capture(cases) {
    const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("BANK_") &&
        !key.startsWith("FIP_") && !key.startsWith("FIU_") && !key.startsWith("AA_")));
    const result = spawnSync(process.execPath, ["../tests/check-portals.mjs"], {
        cwd:"frontend",stdio:"inherit",env:{...env,PORTFOLIO_CASES:JSON.stringify(cases)}
    });
    assert.equal(result.status,0,"Portal screenshots failed");
}
