import test from "node:test";
import assert from "node:assert/strict";
import { riskSignals } from "../src/components/risk.js";
import { api } from "../src/api.js";

test("a timed out write is never automatically replayed", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async () => {
    throw new DOMException("test timeout", "TimeoutError");
  });
  await assert.rejects(api("aa", "/aa/data-requests/REQ-1/execute", { method: "POST" }),
    /Check the latest status before retrying/);
  assert.equal(send.mock.callCount(), 1);
});

test("API validation messages reach the form", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ success: false, message: "Invalid scope" }, { status: 400 }));
  await assert.rejects(api("aa", "/aa/consents"), /Invalid scope/);
});

test("caller cancellation is preserved", async (t) => {
  const signal = AbortSignal.abort();
  t.mock.method(globalThis, "fetch", async (_, options) => options.signal.throwIfAborted());
  await assert.rejects(api("aa", "/aa/consents", { signal }), { name: "AbortError" });
});

test("login uses its own timeout and identifies the unavailable service without replaying credentials", async t => {
  const timeout = t.mock.method(AbortSignal, "timeout", () => new AbortController().signal);
  const send = t.mock.method(globalThis, "fetch", async () => { throw new DOMException("slow", "TimeoutError"); });
  await assert.rejects(api("aa", "/aa/auth/login", { method: "POST" }), /Sign-in timed out.*8082/);
  await assert.rejects(api("bank", "/auth/login", { method: "POST" }), /Sign-in timed out.*8081/);
  assert.equal(timeout.mock.calls[0].arguments[0], 60000);
  assert.equal(send.mock.callCount(), 2);
});

test("risk signals group blocked access by consent and prioritize failed revocations", () => {
  const auditLogs = ["a","a","b","a"].map((consentId,i) => ({
    consentId, action: "REPORT_ACCESS_DENIED", timestamp: "2026-12-0" + (i+1)
  }));
  const alerts = riskSignals({ auditLogs, workflows: [], blockchainAudit: [],
    partnerOperations: [{ operationType: "FIP_CONSENT_REVOKE", referenceId: "c", status: "FAILED" }] });
  assert.equal(alerts.length,3);
  assert.equal(alerts.find(a=>a.reference==="a").count,3);
  assert.equal(alerts.find(a=>a.reference==="c").urgent,true);
  assert.equal(alerts.at(-1).reference,"b");
});

test("expired bank link keeps the signed-in customer session", async t => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ code: "BANK_LINK_EXPIRED", message: "Link expired" }, { status: 401 }));
  const old = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => '{"role":"USER"}', removeItem: () => assert.fail("Customer was signed out") };
  try {
    await assert.rejects(api("aa", "/aa/accounts/authorization/exchange", { method: "POST" }), /Link expired/);
  } finally {
    if (old === undefined) delete globalThis.sessionStorage;
    else globalThis.sessionStorage = old;
  }
});
