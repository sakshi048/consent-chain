import test from "node:test";
import assert from "node:assert/strict";
import { journey } from "../src/components/journey.js";

const request = { requestId: "A", bankReview: "VERIFIED" };
const loan = { status: "CONSENT_REQUESTED", requestId: "A", delivery: "CONSENT_APPROVED" };

test("empty guide never presents sample progress as real", () => {
    assert.deepEqual(journey().states, Array(6).fill("pending"));
});

test("draft, review and customer approval remain separate", () => {
    assert.equal(journey({ status: "DRAFT" }).focus, 0);
    assert.equal(journey({ status: "UNDER_REVIEW" }).focus, 1);
    assert.equal(journey({ ...loan, delivery: "PENDING_CONSENT" }).focus, 2);
});

test("approval is not verification or delivery, and another request cannot confirm it", () => {
    assert.equal(journey(loan).focus, 3);
    assert.equal(journey(loan, { ...request, requestId: "B" }).focus, 3);
    assert.equal(journey(loan, { ...request, bankReview: "HOLD" }).focus, 3);
    assert.equal(journey(loan, request).label, "Awaiting release");
    assert.equal(journey({ ...loan, delivery: "DATA_REQUESTED" }, request).label, "Delivery pending");
});

test("delivered report leaves the decision pending until the lender acts", () => {
    const row = { ...loan, delivery: "DATA_RECEIVED" };
    assert.deepEqual(journey(row).states, ["done", "done", "done", "done", "done", "current"]);
    assert.equal(journey({ ...row, status: "APPROVED" }).states[5], "done");
    assert.equal(journey({ ...row, status: "NEEDS_INFO" }).label, "Reply needed");
});

test("revocation blocks access without erasing historical delivery or decision", () => {
    const row = { ...loan, status: "APPROVED", delivery: "REVOKED" };
    const result = journey(row, { ...request, status: "DATA_RECEIVED" });
    assert.equal(result.label, "Consent revoked");
    assert.deepEqual(result.states, ["done", "done", "stopped", "done", "done", "done"]);
    assert.equal(journey(row).states[4], "done");
});

test("declined before requesting data does not imply a completed consent", () => {
    assert.deepEqual(journey({ status: "DECLINED" }).states, ["done", "pending", "pending", "pending", "pending", "stopped"]);
    assert.equal(journey({ status: "WITHDRAWN" }).states[0], "stopped");
});

test("a failed delivery cannot advance to a decision", () => {
    assert.equal(journey({ ...loan, delivery: "FULFILLMENT_FAILED" }).states[4], "stopped");
    assert.equal(journey({ ...loan, delivery: "EXPIRED" }).states[2], "stopped");
    assert.equal(journey({ ...loan, delivery: "REJECTED" }).states[2], "stopped");
});
