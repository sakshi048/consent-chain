import "./StatusOverview.css";

const labels = {
    ACTIVE: "Active", PENDING: "Awaiting decision", CONSENT_APPROVED: "Awaiting release",
    BANK_REVIEW: "Bank review", HOLD: "On hold", DATA_RECEIVED: "Delivered",
    DATA_REQUESTED: "In progress", FULFILLMENT_FAILED: "Delivery failed", PENDING_CONSENT: "Awaiting consent",
    EXPIRED: "Expired", REJECTED: "Rejected", REVOKED: "Revoked"
};

export default function StatusOverview({ rows, title, ring = false }) {
    if (!rows.length) return null;
    const counts = new Map();
    for (const row of rows) {
        const key = row.status === "CONSENT_APPROVED" && row.bankReview !== "VERIFIED"
            ? (row.bankReview === "HOLD" ? "HOLD" : "BANK_REVIEW") : row.status;
        counts.set(key, (counts.get(key) || 0) + 1);
    }
    const parts = [...counts].sort((a,b) => b[1]-a[1]);
    const total = rows.length;
    const arcs = parts.map(([key,n], index) => {
        const start = parts.slice(0,index).reduce((sum,part) => sum + part[1],0);
        return <circle key={key} data-kind={key} cx="50" cy="50" r="44" pathLength="100"
            strokeDasharray={`${100*n/total} 100`} strokeDashoffset={-100*start/total} />;
    });
    return <section className={ring ? "cc-overview request-ring" : "cc-overview"} aria-label={title}>
        <div className="cc-overview-title"><h2>{title}</h2><span>{rows.length} total</span></div>
        {ring ? <div className="request-chart" aria-hidden="true">
            <svg viewBox="0 0 100 100">{arcs}</svg><strong>{total}</strong>
        </div> : <div className="cc-segments" aria-hidden="true">{parts.map(([key,n]) =>
            <span key={key} data-kind={key} style={{ flexGrow:n }} />)}</div>}
        <ul>{parts.map(([key,n]) => <li key={key}><i data-kind={key} />
            {labels[key] || key}<strong>{n}</strong><span>{(100*n/rows.length).toFixed(1)}%</span></li>)}</ul>
    </section>;
}
