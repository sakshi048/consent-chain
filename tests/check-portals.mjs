// Windows UI smoke checks for disposable.py. Never point this at the development database.
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";

const portfolio = process.env.TEST_PORTFOLIO === "true";
assert.ok((portfolio || process.env.DEMO_SUFFIX) && process.env.TEST_PASSWORD);
const server = createServer(async (req,res) => {
    const path = new URL(req.url, "http://127.0.0.1").pathname;
    try {
        const route = path.match(/^\/api\/(aa|bank)\/(.*)$/);
        if (route) {
            if (req.method !== "GET" && !["/api/aa/aa/auth/login","/api/bank/auth/login"].includes(path)) {
                res.writeHead(405); res.end(); return;
            }
            const body = [];
            for await (const chunk of req) body.push(chunk);
            const port = route[1] === "aa" ? 18082 : 18081;
            const response = await fetch("http://127.0.0.1:" + port + "/" + route[2], {
                method:req.method, redirect:"error",
                headers:{"Content-Type":"application/json", Authorization:req.headers.authorization || ""},
                body:body.length ? Buffer.concat(body) : undefined
            });
            res.writeHead(response.status, {"Content-Type":"application/json","Cache-Control":"no-store"});
            res.end(await response.text());
        } else {
            const file = /^\/assets\/[a-zA-Z0-9_.-]+$/.test(path) ? "dist"+path : "dist/index.html";
            const types = { js:"text/javascript", css:"text/css", png:"image/png", html:"text/html" };
            res.writeHead(200, {"Content-Type": types[file.split(".").pop()] || "application/octet-stream"});
            res.end(readFileSync(file));
        }
    } catch { res.writeHead(502); res.end(); }
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
const origin = "http://127.0.0.1:"+server.address().port;
const dir = mkdtempSync(join(tmpdir(),"cc-portals-"));
const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ["--headless=new","--disable-gpu","--no-first-run","--user-data-dir="+dir,"--remote-debugging-port=0","about:blank"],
    {stdio:"ignore",windowsHide:true});
const results = [];
const extended = !portfolio && process.env.TEST_FINAL === "true";
if (extended) mkdirSync("../target/portal-checks", { recursive:true });
try {
    const portFile = join(dir,"DevToolsActivePort");
    for(let i=0;i<300 && !existsSync(portFile);i++) await wait(200);
    const port = parseInt(readFileSync(portFile,"utf8"));
    const page = (await (await fetch("http://127.0.0.1:"+port+"/json")).json()).find(p=>p.type==="page");
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise(resolve=>ws.onopen=resolve);
    const calls = new Map();
    let id=0;
    ws.onmessage = e => {
        const response=JSON.parse(e.data);
        if (calls.has(response.id)) {
            calls.get(response.id)(response.result);
            calls.delete(response.id);
        }
    };
    const call=(method,params={})=>new Promise(resolve=>{
        calls.set(++id,resolve);
        ws.send(JSON.stringify({id,method,params}));
    });
    const run=async expression=>(await call("Runtime.evaluate",{expression,returnByValue:true}))?.result?.value;
    async function until(expression,label) {
        for(let n=0;n<100;n++) {
            if(await run(expression)) return;
            await wait(250);
        }
        throw Error("Browser timeout on "+label);
    }
    await call("Page.enable");
    const suffix=process.env.DEMO_SUFFIX;
    const cases=portfolio ? JSON.parse(process.env.PORTFOLIO_CASES) : [
        ["USER",1,null,process.env.DEMO_CUSTOMER,"/aa/dashboard"],
        ["FIU",0,"BAJAJ","FIU"+suffix,"/fiu/dashboard"],
        ["FIP",0,"HDFC","FIP"+suffix,"/fip/dashboard"],
        ["ADMIN",2,null,process.env.TEST_ADMIN,"/admin"]
    ];
    for (const width of (portfolio ? [1440] : [1366,390])) for(const [role,tab,bank,user,home,shots] of cases) {
        await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
        await call("Page.navigate",{url:origin+"/login"});
        await until("!!document.querySelector('.auth-submit')","sign-in form");
        await run("sessionStorage.clear(); document.querySelectorAll('.auth-role-tabs button')["+tab+"].click()");
        await wait(150);
        const fields=tab===2 ? {institutionId:user} : bank ? {institutionId:bank,username:user} : {username:user};
        fields.password=process.env.TEST_PASSWORD;
        for (const [name,value] of Object.entries(fields))
            await run("(()=>{const el=document.getElementById("+JSON.stringify(name)+"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,"+JSON.stringify(value)+"); el.dispatchEvent(new Event('input',{bubbles:true}))})()");
        await wait(150);
        const start=performance.now();
        await run("document.querySelector('.auth-submit').click()");
        await until("location.pathname==="+JSON.stringify(home)+" && !!document.querySelector('h1')",role);
        const shellMs=+(performance.now()-start).toFixed(1);
        const overview = role === "ADMIN" ? ".admin-workspace[data-overview=true] .admin-page-heading button:enabled"
            : role === "FIP" ? ".bank-preview" : ".cc-overview";
        await until("!!document.querySelector("+JSON.stringify(overview)+")",role+" overview");
        assert.equal(await run("JSON.parse(sessionStorage.getItem('cc-session')).role"),role);
        if (role === "ADMIN") {
            assert.equal(await run("document.querySelectorAll('.admin-metric-card').length"), 5);
            assert.equal(await run("!!document.querySelector('.admin-audit-panel')"), false);
        }
        const artwork = role === "ADMIN" || role === "USER" ? "Blockchain Nodes" : "Mesh Grid";
        assert.equal(await run("document.querySelector('.review-art')?.dataset.art"), artwork);
        const views = [];
        async function check(name, selector, route) {
            if (route) await call("Page.navigate",{url:origin+route});
            await until("!!document.querySelector("+JSON.stringify(selector)+")",role+" "+name);
            await wait(450);
            const overflow=await run("document.documentElement.scrollWidth-document.documentElement.clientWidth");
            views.push({name,overflow});
            const shot=await call("Page.captureScreenshot",{format:"png",clip:{x:0,y:0,width,height:900,scale:0.75}});
            writeFileSync("../target/portal-checks/"+role+"-"+name+"-"+width+".png",Buffer.from(shot.data,"base64"));
            console.log(role, name, width, overflow);
            assert.equal(overflow,0,role+" "+name+" page overflow");
        }
        if (portfolio) {
            mkdirSync("../target/portfolio-screens", {recursive:true});
            for (const [name, path, selector, height = 940] of shots) {
                assert.match(name, /^[a-z-]+$/);
                assert.match(path, /^\/(aa|fiu|fip|admin)\b/);
                await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
                if (path !== home) await call("Page.navigate",{url:origin+path});
                await until("!!document.querySelector("+JSON.stringify(selector)+")",name);
                await wait(850);
                assert.equal(await run("document.documentElement.scrollWidth-document.documentElement.clientWidth"),0);
                const fullHeight = await run("Math.max(innerHeight, document.documentElement.scrollHeight)");
                assert.ok(fullHeight > 0 && fullHeight < 5000);
                const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true,
                    clip:{x:0,y:0,width,height:fullHeight,scale:1}});

                writeFileSync("../target/portfolio-screens/"+name+".png", Buffer.from(shot.data,"base64"));
                console.log("Screenshot",name);
            }
            await run("sessionStorage.clear()");
            continue;
        }
        if (extended) await check("overview",overview);
        await run("document.querySelector('button[aria-label^=Notifications]').click()");
        await until("!!document.querySelector('aside[aria-label=Notifications] a')",role+" inbox");
        const overflow=await run("document.documentElement.scrollWidth-document.documentElement.clientWidth");
        if (extended) {
            await run("document.querySelector('button[aria-label^=Notifications]').click()");
            const id = encodeURIComponent(process.env.REQUEST);
            if (role === "FIU") {
                await run("document.querySelector('.customer-motion').click()");
                await run("document.querySelector('.fiu-stat-card:last-child').click()");
                await until("document.querySelectorAll('.fiu-table-row').length===2", "delivered filter");
                await check("queue",".fiu-table-row");
                await check("applications",".loan-row","/fiu/applications");
                assert.equal(await run("document.querySelector('.review-art').dataset.paused"),"true");
                await run("document.querySelector('.customer-motion').click()");
                await run("document.querySelector('.loan-row').click()");
                await check("application",".loan-facts");
                await check("compose",".fiu-preview","/fiu/requests/new?application="+encodeURIComponent(process.env.APPLICATION));
                await check("detail",".fiu-data-cta","/fiu/requests/"+id);
                await run("document.querySelector('[aria-label=\"Refresh request\"]').click()");
                await wait(250);
                await check("refreshed",".fiu-data-cta");
                await check("report",".report-ledger tbody tr","/fiu/requests/"+id+"/data");
                await check("revoked",".report-alert","/fiu/requests/"+encodeURIComponent(process.env.BLOCKED)+"/data");
                assert.equal(await run("document.querySelectorAll('.cc-report').length"),0);
            } else if (role === "FIP") {
                await check("queue",".bank-lanes","/fip/requests");
                await check("detail",".fip-request-detail-page","/fip/requests/"+id);
            } else {
                const names=role === "ADMIN"
                    ? ["users","accounts","consents","workflows","partnerOperations","integrations","auditLogs","blockchainAudit"]
                    : ["applications","requests","consents","accounts","audit","profile"];
                for (const [index, name] of names.entries()) {
                    const attr = role === "ADMIN" ? "section" : "view";
                    await run("document.querySelectorAll('.portal-nav .portal-nav-item')["+(index+1)+"].click()");
                    await check(name,"[data-"+attr+"="+name+"]");
                }
            }
        }
        results.push({journeyStartedAt:process.env.RUN_STARTED,role,width,shellMs,overflow,views});
        writeFileSync(process.env.TEST_FINAL === "true" ? "../tests/validation/browser.json" : "../tests/results/browser.json",JSON.stringify(results,null,2)+"\n");
        console.log("Portal",role,width,overflow);
        assert.equal(overflow,0);
        await run("sessionStorage.clear()");
    }
    ws.close();
} finally {
    edge.kill();
    server.closeAllConnections();
    server.close();
}
