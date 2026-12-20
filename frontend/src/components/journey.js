// A delivery can remain in the history after access ends. Use the application
// projection for current access, and only the matching request for bank review.
export function journey(row, request) {
    const states = Array(6).fill("pending");
    if (!row) return { states, focus: 0, label: "How it works" };
    const { status, delivery, requestId } = row;
    const verified = requestId && request?.requestId === requestId && request.bankReview === "VERIFIED";
    const decided = ["APPROVED", "DISBURSED", "OFFER_ACCEPTED", "OFFER_REJECTED", "DECLINED"].includes(status);
    const reviewed = ["REPORT_REVIEWED", "NEEDS_INFO", "APPROVED", "DISBURSED", "OFFER_ACCEPTED", "OFFER_REJECTED"].includes(status)
        || row.history?.some(event => event.action === "review-report");
    const delivered = reviewed || delivery === "DATA_RECEIVED" ||
        (requestId && request?.requestId === requestId && request.status === "DATA_RECEIVED");
    const sent = ["DATA_REQUESTED", "FULFILLMENT_FAILED"].includes(delivery);
    const stop = { REJECTED: "Consent declined", REVOKED: "Consent revoked", EXPIRED: "Consent expired",
        UNAVAILABLE: "Access unavailable", FULFILLMENT_FAILED: "Delivery failed" }[delivery];
    if (status !== "DRAFT") states[0] = "done";
    if (requestId) states[1] = "done";
    if (delivered || sent || verified || delivery === "CONSENT_APPROVED") states[2] = "done";
    if (delivered || sent || verified) states[3] = "done";
    if (delivered) states[4] = "done";
    if (decided) states[5] = ["DECLINED","OFFER_REJECTED"].includes(status) ? "stopped" : "done";

    const labels = { DRAFT: "Draft", SUBMITTED: "Submitted", UNDER_REVIEW: "Under review",
        NEEDS_INFO: "Reply needed", REPORT_REVIEWED: "Decision pending", APPROVED: "Approved",
        DECLINED: "Declined", WITHDRAWN: "Withdrawn", DISBURSED: "Disbursed (demo)",
        OFFER_ACCEPTED: "Offer accepted", OFFER_REJECTED: "Offer rejected" };
    let focus = states.indexOf("pending");
    if (stop) {
        focus = ["UNAVAILABLE","FULFILLMENT_FAILED"].includes(delivery) ? 4 : 2;
        states[focus] = "stopped";
    } else if (status === "WITHDRAWN") {
        focus = 0;
        states[0] = "stopped";
    } else if (decided) focus = 5;
    else {
        if (status === "NEEDS_INFO") focus = delivered ? 5 : 0;
        states[focus] = "current";
    }
    const phase = ["Draft", "Review pending", "Awaiting consent", "Bank review",
        verified && !sent ? "Awaiting release" : "Delivery pending", "Report delivered"][focus];
    return { states, focus, label: stop || labels[status] || phase };
}
