const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const stages = { DRAFT: "Draft", SUBMITTED: "Submitted", UNDER_REVIEW: "Under review",
    CONSENT_REQUESTED: "Consent requested", REPORT_REVIEWED: "Decision pending", NEEDS_INFO: "Reply needed",
    DISBURSED: "Disbursed (demo)", OFFER_ACCEPTED: "Offer accepted", OFFER_REJECTED: "Offer rejected", APPROVED: "Approved", WITHDRAWN: "Withdrawn", DECLINED: "Declined" };
const date = value => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const deliveryLabels = {
    PENDING_CONSENT: "Awaiting consent", CONSENT_APPROVED: "Consent approved", DATA_REQUESTED: "Delivery pending",
    DATA_RECEIVED: "Report delivered", REJECTED: "Consent declined", REVOKED: "Consent revoked",
    EXPIRED: "Consent expired", UNAVAILABLE: "Report unavailable", FULFILLMENT_FAILED: "Delivery failed"
};
const statusLabel = row => row.status === "CONSENT_REQUESTED" && row.delivery ?
    deliveryLabels[row.delivery] || stages[row.status] : stages[row.status];

export { money, stages, date, deliveryLabels, statusLabel };
