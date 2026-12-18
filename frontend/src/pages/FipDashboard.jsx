import StatusOverview from "../components/StatusOverview";
import ConsentTimeline from "../components/ConsentTimeline";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FiActivity, FiAlertTriangle, FiArrowRight, FiCheckCircle, FiClock, FiFileText, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import "./FipDashboard.css";

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const labels = { CONSENT_APPROVED: "Consent approved", DATA_REQUESTED: "In fulfillment", DATA_RECEIVED: "Data delivered", FULFILLMENT_FAILED: "Delivery failed", PENDING_CONSENT: "Waiting for consent", REJECTED: "Rejected", ACTIVE: "Active", REVOKED: "Revoked", EXPIRED: "Expired" };
    const text = labels[value] || String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = ["DATA_RECEIVED", "ACTIVE", "CONSENT_APPROVED"].includes(value)
        ? "bg-emerald-100 text-emerald-800"
        : ["REJECTED", "REVOKED", "FULFILLMENT_FAILED", "EXPIRED"].includes(value) ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`fip-status inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
}

function date(value, withTime = false) {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-IN", withTime ? undefined : { day: "2-digit", month: "short", year: "numeric" });
}

function shortHash(value) {
    if (!value) return "—";
    const hash = String(value);
    return hash.length > 24 ? `${hash.slice(0, 12)}…${hash.slice(-8)}` : hash;
}

function BankReview({ request, onReviewed }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    async function review(decision) {
        setBusy(true);
        setError("");
        try {
            const result = await api("aa", "/aa/data-requests/" + encodeURIComponent(request.requestId) + "/bank-review",
                { method: "POST", body: { decision, previous: request.bankReview || null } });
            onReviewed(result);
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }
    return <section className="rounded-xl border border-slate-200 bg-white p-5 my-4">
        <h3 className="font-semibold">Account verification · {request.bankReview || "Pending"}</h3>
        {request.bankReviewedAt && <p>{date(request.bankReviewedAt,true)}</p>}
        {request.status === "CONSENT_APPROVED" && request.bankReview !== "VERIFIED" &&
            <><p className="text-sm my-3">Review the purpose, dates and scopes. Verification checks the active consent and account link. Only the customer can release records.</p>
            <div className="flex gap-2 flex-wrap">
                {!request.bankReview && <button disabled={busy} className="cc-btn danger" onClick={() => review("HOLD")}>Place on hold</button>}
                <button disabled={busy} className="cc-btn positive" onClick={() => review("VERIFIED")}>Verify account</button>
            </div></>}
        {error && <p role="alert">{error}</p>}
    </section>;
}

function RequestDetails({ selected, consent, auditEvents, onBack, onReviewed }) {
    if (!selected) return <section className={`${panel} fip-detail-card`}><p className="fip-empty-state">Loading request details…</p></section>;
    const scopes = Array.isArray(consent?.dataScopes) ? consent.dataScopes.join(", ") : Array.isArray(selected.dataScopes) ? selected.dataScopes.join(", ") : selected.dataScopes || "—";
    return <div className="fip-request-detail-page">
        <button type="button" className="fip-back-link" onClick={onBack}>← Back to Consent requests</button>
        <section className={`${panel} fip-detail-hero`}><div><p className="fip-eyebrow">AUTHORIZED REQUEST</p><h2>{consent?.purpose || selected.purpose || "Consent-authorized data request"}</h2><p>{selected.requestId} <span>·</span> {selected.consentId || "Consent record unavailable"}</p></div><Status value={selected.status} /></section>
        <div className="fip-detail-grid">
            <section className={`${panel} fip-detail-card`}><header><h3>Request details</h3><p>Delivery state and requested data</p></header><dl className="fip-detail-fields">
                <div><dt>Request ID</dt><dd>{selected.requestId}</dd></div>
                <div><dt>Request status</dt><dd><Status value={selected.status} /></dd></div>
                <div><dt>Consent ID</dt><dd>{selected.consentId || "—"}</dd></div>
                <div><dt>Delivery attempts</dt><dd>{selected.fulfillmentAttempts || 0}</dd></div>
                <div><dt>Purpose</dt><dd>{consent?.purpose || selected.purpose || "—"}</dd></div>
                <div><dt>Authorized scopes</dt><dd>{scopes}</dd></div>
                <div><dt>Requested data period</dt><dd>{date(consent?.fromDate || selected.fromDate)} – {date(consent?.toDate || selected.toDate)}</dd></div>
                <div><dt>Request created</dt><dd>{date(selected.createdAt, true)}</dd></div>
                {selected.lastError && <div className="fip-detail-error" role="alert"><dt>Latest delivery exception</dt><dd>{selected.lastError}</dd></div>}
            </dl></section>
            <section className={`${panel} fip-detail-card`}><header><h3>Consent & audit</h3><p>Consent status and traceable lifecycle events</p></header><dl className="fip-detail-fields">
                <div><dt>Consent status</dt><dd>{consent ? <Status value={consent.status} /> : "—"}</dd></div>
                <div><dt>Consent expires</dt><dd>{date(consent?.expiresAt)}</dd></div>
            </dl>
                {selected.consentId && <ConsentTimeline key={selected.consentId} consentId={selected.consentId} />}
            {(selected.bankReview || selected.status === "CONSENT_APPROVED") && <BankReview key={selected.requestId} request={selected} onReviewed={onReviewed} />}
            {selected.consentId && <details className="fip-audit-accordion"><summary>Blockchain audit <span>{auditEvents.length}</span></summary>{auditEvents.length ? <div className="fip-audit-events">{auditEvents.map((event, index) => <article key={`${event.eventType}-${index}`}><div><strong>{event.eventType}</strong><Status value={event.status} /></div><p>{date(event.recordedAt, true)}</p><p title={event.transactionHash || "Transaction hash unavailable"}>Transaction: {shortHash(event.transactionHash)}</p><p className="fip-audit-verified">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p>{event.message && <p>{event.message}</p>}</article>)}</div> : <p className="fip-empty-state">No blockchain audit events are available yet.</p>}</details>}
            </section>
        </div>
        <p className="fip-permissions-note">This FIP portal reviews authorized requests and tracks fulfillment. Consent decisions remain with the AA user.</p>
    </div>;
}

export default function FipDashboard() {
    const navigate = useNavigate();
    const location = useLocation();
    const { requestId } = useParams();
    const session = getSession();
    const [requests, setRequests] = useState([]);
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const activeSection = location.pathname.startsWith("/fip/requests") ? "requests" : "dashboard";
    const isDetailView = Boolean(requestId);

    const loadRequests = useCallback(async () => {
        setError("");
        try {
            const data = await api("aa", "/aa/data-requests");
            setRequests(Array.isArray(data) ? data : []);
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { const timer = window.setTimeout(loadRequests, 0); return () => window.clearTimeout(timer); }, [loadRequests]);

    const recentRequests = useMemo(() => [...requests]
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 4), [requests]);
    const visibleRequests = useMemo(() => requests.filter((request) => {
        const matchesQuery = `${request.requestId} ${request.purpose} ${request.consentId} ${request.status}`.toLowerCase().includes(query.toLowerCase());
        return matchesQuery && (statusFilter === "ALL" || request.status === statusFilter);
    }), [requests, query, statusFilter]);
    const counts = useMemo(() => ({
        incoming: requests.filter((r) => r.status === "CONSENT_APPROVED" && r.bankReview !== "VERIFIED").length,
        active: requests.filter((r) => r.status === "DATA_REQUESTED").length,
        received: requests.filter((r) => r.status === "DATA_RECEIVED").length,
        exceptions: requests.filter((r) => r.status === "FULFILLMENT_FAILED").length,
    }), [requests]);
    const stats = [
        ["Awaiting verification", counts.incoming, FiClock, "awaiting"],
        ["In fulfillment", counts.active, FiActivity, "working"],
        ["Data received", counts.received, FiCheckCircle, "complete"],
        ...(counts.exceptions > 0 ? [["Exceptions", counts.exceptions, FiAlertTriangle, "exception"]] : []),
    ];

    const openRequest = useCallback(async (request, keepLocation = false) => {
        if (!keepLocation) navigate(`/fip/requests/${encodeURIComponent(request.requestId)}`);
        setSelected(request);
        setConsent(null);
        setAuditEvents([]);
        setError("");
        try {
            const current = await api("aa", `/aa/data-requests/${encodeURIComponent(request.requestId)}`);
            setSelected(current);
            if (current.consentId) {
                try { setConsent(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}`)); }
                catch { setConsent(null); }
                try { setAuditEvents(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}/blockchain-audit`)); }
                catch { setAuditEvents([]); }
            }
        } catch (e) { setError(e.message); }
    }, [navigate]);

    useEffect(() => {
        if (!requestId || loading) return;
        const request = requests.find((item) => item.requestId === requestId);
        if (!request || selected?.requestId === request.requestId) return;
        const timer = window.setTimeout(() => openRequest(request, true), 0);
        return () => window.clearTimeout(timer);
    }, [loading, openRequest, requestId, requests, selected?.requestId]);

    const navItems = [
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fip/dashboard" },
        { key: "requests", label: "Consent requests", iconName: "requests", href: "/fip/requests" },
    ];
    const title = isDetailView ? "Request details" : activeSection === "dashboard" ? "Dashboard" : "Consent requests";

    return <PortalShell role="FIP" active={activeSection} pageTitle={title} showRefreshButton={false} compactNav navItems={navItems}>
        <main className="role-dashboard fip-dashboard mx-auto max-w-7xl px-5 py-8">
            <div className="fip-page-heading">
                <div><p className="fip-eyebrow">{session?.institutionId || "FINANCIAL INFORMATION PROVIDER"} · OPERATIONS</p><h1>{isDetailView ? "Request details" : activeSection === "dashboard" ? "Institution overview" : "Consent request queue"}</h1>
                    <p>{isDetailView ? "Review consent terms, fulfillment status, and audit events." : activeSection === "dashboard" ? "Monitor authorized requests routed to your institution." : "Review the requests and consent records routed to this institution."}</p></div>
                <div className="fip-page-actions">{isDetailView && <button type="button" onClick={() => navigate("/fip/requests")} className="fip-refresh-button">← Request queue</button>}<button onClick={loadRequests} className="fip-refresh-button"><FiRefreshCw /> Refresh</button></div>
            </div>
            {activeSection === "dashboard" && <div className={`fip-stat-grid count-${stats.length}`}>{stats.map(([label, value, Icon, tone]) => <div className={`fip-stat-card ${tone}`} key={label}><span className="fip-stat-icon"><Icon /></span><div><span>{label}</span><strong>{loading ? "—" : value}</strong></div></div>)}</div>}
            {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

            {activeSection === "dashboard" && <StatusOverview title="Request status" rows={requests} />}
            {activeSection === "dashboard" ? <section className={`${panel} fip-recent-panel`}>
                <div className="fip-section-heading"><div><p className="fip-eyebrow">LIVE WORKFLOW</p><h2>Recent requests</h2><p>Latest activity routed to {session?.institutionId || "your institution"}.</p></div>
                    <button type="button" onClick={() => navigate("/fip/requests")} className="fip-link-button">View request queue <FiArrowRight /></button></div>
                {loading ? <p className="fip-empty-state">Loading requests…</p> : recentRequests.length === 0 ? <div className="fip-dashboard-empty"><span><FiFileText /></span><h3>No requests yet</h3><p>Consent-authorized requests will appear here when routed to your institution.</p><button type="button" onClick={() => navigate("/fip/requests")} className="fip-link-button">Open consent request queue <FiArrowRight /></button></div> : <div className="fip-recent-list">{recentRequests.map((request) => <button key={request.requestId} type="button" onClick={() => openRequest(request)} className="fip-recent-row">
                    <span className="fip-request-mark"><FiActivity /></span><span className="fip-recent-main"><strong>{request.requestId}</strong><small>{request.purpose || "Data request"} <i>·</i> {request.consentId || "Consent record pending"}</small></span><Status value={request.status} /><FiArrowRight className="fip-row-arrow" />
                </button>)}</div>}
                {recentRequests.length > 0 && <div className="fip-note"><span>Consent decisions stay with the AA user.</span><span>FIP reviews authorized requests and delivery status.</span></div>}
            </section> : isDetailView ? <RequestDetails onReviewed={row => { setSelected(row); setRequests(prev => prev.map(r => r.requestId === row.requestId ? row : r)); }} selected={selected?.requestId === requestId ? selected : null} consent={consent} auditEvents={auditEvents} onBack={() => navigate("/fip/requests")} /> : <section className={`${panel} fip-queue-panel overflow-hidden`}>
                <div className="fip-section-heading"><div><p className="fip-eyebrow">REVIEW & TRACE</p><h2>Request queue</h2><p>Authorized requests routed to this FIP.</p></div><div className="fip-queue-tools"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter requests by status"><option value="ALL">All statuses</option><option value="CONSENT_APPROVED">Approved</option><option value="DATA_REQUESTED">In fulfillment</option><option value="DATA_RECEIVED">Data delivered</option><option value="FULFILLMENT_FAILED">Delivery failed</option><option value="REVOKED">Revoked</option></select><input value={query} onChange={(event) => setQuery(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search requests" aria-label="Search requests" /></div></div>
                {loading ? <p className="fip-empty-state">Loading requests…</p> : visibleRequests.length === 0 ? <p className="fip-empty-state">{requests.length ? "No requests match these filters." : "No consent requests have reached this institution yet."}</p> : <div className="fip-table-wrap"><table className="fip-request-table text-left text-sm"><colgroup><col className="request-col" /><col className="purpose-col" /><col className="consent-col" /><col className="requested-col" /><col className="status-col" /><col className="action-col" /></colgroup><thead><tr><th>Request</th><th>Purpose</th><th>Consent ID</th><th>Requested</th><th>Request status</th><th>Details</th></tr></thead><tbody>{visibleRequests.map((request) => <tr key={request.requestId} className="fip-table-row"><td className="fip-request-id">{request.requestId}</td><td className="fip-purpose-cell">{request.purpose || "—"}</td><td className="fip-consent-cell">{request.consentId || "—"}</td><td className="fip-date-cell">{date(request.createdAt)}</td><td><Status value={request.status} /></td><td><button type="button" className="fip-row-detail-button" onClick={() => openRequest(request)}>View details <FiArrowRight /></button></td></tr>)}</tbody></table></div>}
            </section>}
            {activeSection === "dashboard" && <p className="fip-permissions-note">Request status is read from the aggregator for this signed-in institution. The AA user controls consent approval or revocation; this portal does not make consent decisions.</p>}
        </main>
    </PortalShell>;
}
