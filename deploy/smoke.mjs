// Use only on a fresh, disposable local installation. This links a fictional account.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const origin = process.env.PUBLIC_ORIGIN;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
assert.equal(process.argv[2], "--disposable");
const prefix = "/api/aa/aa";
async function call(path, { body, token, status = 200 } = {}) {
    const form = body instanceof URLSearchParams;
    const res = await fetch(origin + path, {
        redirect: "manual",
        method: body ? "POST" : "GET",
        headers: {
            // A rolling restart can outlive the gateway's keep-alive timeout.
            Connection: "close",
            ...(body && !form ? { "Content-Type": "application/json" } : {}),
            ...(token ? { Authorization: "Bearer " + token } : {}),
        },
        body: form ? body : JSON.stringify(body),
        signal: AbortSignal.timeout(60000),
    });
    assert.equal(res.status, status, path.split("?")[0] + " returned " + res.status);
    if (status === 302) return new URL(res.headers.get("location"));
    if (status !== 200) return;
    return res.headers.get("content-type")?.includes("application/json") ? res.json() : res.text();
}
for (const path of ["/", "/login", "/aa/dashboard", "/aa/bank-callback"]) {
    assert.match(await call(path), /id="root"/);
}
for (const path of ["/api/bank/auth/register", "/bank/authorization/exchange", "/actuator/health"]) {
    await call(path, {status: 404});
}
await call(prefix + "/auth/register", {body:{}, status:403});
console.log("PASS gateway route isolation and SPA refresh");
let owner;
for (const [role, username, password, institutionId] of [
    ["USER", "aa.ramlal", process.env.DEMO_CUSTOMER_PASSWORD],
    ["ADMIN", "admin", process.env.AA_ADMIN_BOOTSTRAP_PASSWORD],
    ["FIP", "hdfc.fip", process.env.DEMO_FIP_PASSWORD, "HDFC"],
    ["FIU", "bajaj.fiu", process.env.DEMO_FIU_PASSWORD, "BAJAJ"],
]) {
    const login = await call((institutionId ? "/api/bank" : prefix) + "/auth/login",
        {body: {username, password, institutionId}});
    assert.equal(login.role, role);
    assert.ok(login.accessToken);
    if (role === "USER") owner = login.accessToken;
    await call(prefix + (role === "ADMIN" ? "/admin/users" : "/notifications"), {token: login.accessToken});
    console.log("PASS", role);
}
const begin = await call(prefix + "/accounts/authorization/start", {body: {}, token: owner});
const start = new URL(begin.authorizationUrl);
assert.equal(start.origin, origin);
assert.equal(start.searchParams.get("redirectUri"), origin + "/aa/bank-callback");
assert.match(await call(start.pathname + start.search), /bank-login/);
const state = start.searchParams.get("state");
const form = await call("/bank/authorization/verify", {body: new URLSearchParams({
    username: "ramlal.patil", password: process.env.DEMO_BANK_PASSWORD, state,
    redirectUri: start.searchParams.get("redirectUri")
})});
const selection = new URLSearchParams();
for (const key of ["sessionId","accountId"]) {
    const value = form.match(new RegExp("name='"+key+"' value='([^']+)'"))?.[1];
    assert.ok(value, "Missing bank field " + key);
    selection.set(key, value);
}
if (process.argv.includes("--restart")) {
    assert.equal(process.env.COMPOSE_FILE, "deploy/compose.yaml");
    assert.ok(process.env.COMPOSE_PROJECT_NAME);
    const docker = (...args) => promisify(execFile)("docker", ["compose", ...args]);
    console.log("Restarting bank and aggregator with a pending selection");
    await docker("restart", "bank", "aggregator");
    await docker("up", "-d", "--wait", "--wait-timeout", "240");
    console.log("PASS both services healthy after restart");
}
const callback = await call("/bank/authorization/select", {body:selection, status:302});
assert.equal(callback.origin + callback.pathname, origin + "/aa/bank-callback");
assert.equal(callback.searchParams.get("state"), state);
const grant = {state, code:callback.searchParams.get("code")};
const exchange = prefix + "/accounts/authorization/exchange";
const linked = await call(exchange, {body:grant, token:owner});
assert.ok(linked.id && linked.accountNumberLastFour && !linked.accountNumber);
await call(exchange, {body:grant, token:owner, status:401});
console.log("PASS hosted authorization, masked link, and replay rejection");
