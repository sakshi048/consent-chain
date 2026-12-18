import test from "node:test";
import assert from "node:assert/strict";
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
