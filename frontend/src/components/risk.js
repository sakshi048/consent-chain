// Counts indicate review priorities, not conclusions about a user's intent.
export function riskSignals({ auditLogs, workflows, partnerOperations, blockchainAudit }) {
    const groups = new Map();
    for (const log of auditLogs) {
        if (log.action !== "REPORT_ACCESS_DENIED") continue;
        const key = log.consentId || log.id;
        const entry = groups.get(key) || { reference: key, count: 0, time: "", section: "auditLogs", title: "Blocked report access" };
        entry.count++;
        if (log.timestamp > entry.time) entry.time = log.timestamp;
        groups.set(key, entry);
    }
    const rows = [...groups.values()].map(row => ({ ...row, urgent: row.count >= 3 }));
    for (const row of workflows) {
        if (row.status === "FULFILLMENT_FAILED") rows.push({ reference: row.requestId, title: "Delivery failed",
            section: "workflows", count: row.fulfillmentAttempts, time: row.lastAttemptAt, urgent: row.fulfillmentAttempts >= 3 });
    }
    for (const row of partnerOperations) {
        if (row.status === "FAILED") rows.push({ reference: row.referenceId, title: "Partner sync failed",
            section: "partnerOperations", count: row.attempts, time: row.lastAttemptAt, urgent: row.operationType?.includes("REVOKE") });
    }
    for (const row of blockchainAudit) {
        if (row.status === "FAILED") rows.push({ reference: row.consentId, title: "Audit submission failed",
            section: "blockchainAudit", count: row.attempts, time: row.recordedAt, urgent: row.attempts >= 3 });
    }
    return rows.sort((x,y) => Number(Boolean(y.urgent)) - Number(Boolean(x.urgent)) || String(y.time || "").localeCompare(String(x.time || "")));
}
