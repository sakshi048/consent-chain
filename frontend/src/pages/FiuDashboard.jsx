import StatusOverview from "../components/StatusOverview";
import FinancialReport, { ReportAlert } from "../components/FinancialReport";
import ConsentTimeline from "../components/ConsentTimeline";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FiActivity, FiArrowRight, FiCheckCircle, FiClock, FiFileText, FiBriefcase, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import "./FiuDashboard.css";

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const labels = { PENDING_CONSENT: "Waiting for consent", CONSENT_APPROVED: "Approved", DATA_REQUESTED: "In progress", DATA_RECEIVED: "Data delivered", FULFILLMENT_FAILED: "Delivery failed", REJECTED: "Rejected" };
    const text = labels[value] || String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = ["DATA_RECEIVED", "ACTIVE", "CONSENT_APPROVED"].includes(value)
        ? "bg-emerald-100 text-emerald-800"
        : ["REJECTED", "REVOKED", "EXPIRED", "FULFILLMENT_FAILED"].includes(value) ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`fiu-status inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
}

function formatDataDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function shortHash(value) {
    if (!value) return "—";
    const hash = String(value);
    return hash.length > 24 ? `${hash.slice(0, 12)}…${hash.slice(-8)}` : hash;
}

function RequestDetails({ selected, consent, auditEvents, onViewData, onBack }) {
    if (!selected) return <section className={`${panel} fiu-request-detail-page`}><p className="fiu-empty-state">Loading request details…</p></section>;
    const scopes = Array.isArray(selected.dataScopes) ? selected.dataScopes.join(", ") : selected.dataScopes || "—";
    return <div className="fiu-request-detail-page">
        <button type="button" className="fiu-back-link" onClick={onBack}>← Back to My requests</button>
        <section className={`${panel} fiu-detail-hero`}><div><p className="fiu-eyebrow">REQUEST RECORD</p><h2>{selected.purpose || "Data request"}</h2><p>{selected.requestId} <span>·</span> {selected.fipId || "Customer choice"}</p></div><Status value={selected.status} /></section>
        <div className="fiu-detail-grid">
            <section className={`${panel} fiu-detail-card`}><header><h3>Request details</h3><p>Purpose and requested data period</p></header><dl className="fiu-detail-fields">
                <div><dt>Request ID</dt><dd>{selected.requestId}</dd></div>
                <div><dt>Request status</dt><dd><Status value={selected.status} /></dd></div>
                <div><dt>Financial information provider</dt><dd>{selected.fipId || "Customer choice"}</dd></div>
                <div><dt>Purpose</dt><dd>{selected.purpose || "—"}</dd></div>
                <div><dt>Requested scopes</dt><dd>{scopes}</dd></div>
                <div><dt>Requested data period</dt><dd>{selected.fromDate ? formatDataDate(selected.fromDate) : "—"} – {selected.toDate ? formatDataDate(selected.toDate) : "—"}</dd></div>
                <div><dt>Created</dt><dd>{selected.createdAt ? new Date(selected.createdAt).toLocaleString("en-IN") : "—"}</dd></div>
                {selected.lastError && <div className="fiu-detail-error" role="alert"><dt>Latest delivery issue</dt><dd>{selected.lastError}</dd></div>}
            </dl></section>
            <section className={`${panel} fiu-detail-card`}><header><h3>Consent record</h3><p>Consent state and audit events from the AA service</p></header><dl className="fiu-detail-fields">
                <div><dt>Consent ID</dt><dd>{selected.consentId || "Pending AA decision"}</dd></div>
                {consent && <><div><dt>Consent status</dt><dd><Status value={consent.status} /></dd></div><div><dt>Consent expires</dt><dd>{consent.expiresAt ? formatDataDate(consent.expiresAt) : "—"}</dd></div></>}
            </dl>
            {selected.consentId && <ConsentTimeline key={selected.consentId} consentId={selected.consentId} />}
            {selected.consentId && <details className="fiu-audit-accordion"><summary>Consent audit trail <span>{auditEvents.length}</span></summary>{auditEvents.length ? <div className="fiu-audit-events">{auditEvents.map((event, index) => <article key={`${event.eventType}-${index}`}><div><strong>{event.eventType}</strong><Status value={event.status} /></div><p>{event.recordedAt ? new Date(event.recordedAt).toLocaleString("en-IN") : "—"}</p><p title={event.transactionHash || "Transaction hash unavailable"}>Transaction: {shortHash(event.transactionHash)}</p><p className="fiu-audit-verified">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p>{event.message && <p>{event.message}</p>}</article>)}</div> : <p className="fiu-empty-state">No audit events are available yet.</p>}</details>}
            </section>
        </div>
        {selected.status === "DATA_RECEIVED" && (["REVOKED", "EXPIRED"].includes(consent?.status) ? <ReportAlert blocked /> : <section className="fiu-data-cta"><div><span><FiArrowRight /></span><div><strong>Financial data delivered</strong><p>View the delivered records while consent is active.</p></div></div><button type="button" className="fiu-new-request-button" onClick={onViewData}>View report <FiArrowRight /></button></section>)}
    </div>;
}

export default function FiuDashboard() {
    const navigate = useNavigate();
    const location = useLocation();
    const { requestId: dataRequestId } = useParams();
    const session = getSession();
    const [requests, setRequests] = useState([]);
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [filter, setFilter] = useState("ALL");
    const [query, setQuery] = useState("");
    const isDataView = Boolean(dataRequestId) && location.pathname.endsWith("/data");
    const isRequestDetailView = Boolean(dataRequestId) && !isDataView;
    const activeSection = location.pathname.startsWith("/fiu/requests") ? "requests" : "dashboard";

    const loadRequests = useCallback(async () => {
        setError("");
        try {
            const data = await api("aa", "/aa/data-requests");
            setRequests(Array.isArray(data) ? data : []);
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { const timer = window.setTimeout(loadRequests, 0); return () => window.clearTimeout(timer); }, [loadRequests]);

    const counts = useMemo(() => ({
        total: requests.length,
        waiting: requests.filter((r) => r.status === "PENDING_CONSENT").length,
        approved: requests.filter((r) => ["CONSENT_APPROVED", "DATA_REQUESTED"].includes(r.status)).length,
        received: requests.filter((r) => r.status === "DATA_RECEIVED").length,
        rejected: requests.filter((r) => r.status === "REJECTED").length,
    }), [requests]);
    const recentRequests = useMemo(() => [...requests].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 4), [requests]);
    const visibleRequests = useMemo(() => requests.filter((r) => (filter === "ALL" || r.status === filter) && `${r.requestId} ${r.purpose} ${r.fipId} ${r.status}`.toLowerCase().includes(query.toLowerCase())), [requests, query, filter]);

    const openRequest = useCallback(async (request, keepLocation = false) => {
        if (!keepLocation) navigate(`/fiu/requests/${encodeURIComponent(request.requestId)}`);
        setSelected(request); setConsent(null); setAuditEvents([]); setError("");
        try {
            const current = await api("aa", `/aa/data-requests/${encodeURIComponent(request.requestId)}`);
            setSelected(current);
            if (current.consentId) {
                try { setConsent(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}`)); } catch { /* Keep the request details visible if consent lookup is temporarily unavailable. */ }
                try { setAuditEvents(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}/blockchain-audit`)); } catch { setAuditEvents([]); }
            }
        } catch (e) { setError(e.message); }
    }, [navigate]);

    useEffect(() => {
        if (activeSection !== "requests" || loading) return;
        const requestId = dataRequestId || new URLSearchParams(location.search).get("requestId");
        const request = requests.find((item) => item.requestId === requestId);
        if (!request || selected?.requestId === request.requestId) return;
        const timer = window.setTimeout(() => openRequest(request, Boolean(dataRequestId)), 0);
        return () => window.clearTimeout(timer);
    }, [activeSection, dataRequestId, isDataView, loading, location.search, openRequest, requests, selected?.requestId]);

    const stats = [["All requests", counts.total, FiActivity, "awaiting"], ["Waiting for consent", counts.waiting, FiClock, "awaiting"], ["Approved", counts.approved, FiCheckCircle, "complete"], ["Data delivered", counts.received, FiArrowRight, "working"]];
    const navItems = [
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fiu/dashboard" },
        { key: "applications", label: "Applications", iconName: "operations", href: "/fiu/applications" },
        { key: "requests", label: "My requests", iconName: "requests", count: counts.waiting, href: "/fiu/requests" },
    ];

    return <PortalShell role="FIU" active={activeSection} pageTitle={isDataView ? "Delivered data" : isRequestDetailView ? "Request details" : activeSection === "dashboard" ? "Dashboard" : "My requests"} showRefreshButton={false} compactNav navItems={navItems}>
        <main className="role-dashboard fiu-dashboard mx-auto max-w-7xl px-5 py-8">
            <div className="fiu-page-heading">
                <div><p className="fiu-eyebrow">{session?.institutionId || "FINANCIAL INFORMATION USER"} · OPERATIONS</p><h1>{isDataView ? "Financial report" : isRequestDetailView ? "Request details" : activeSection === "dashboard" ? "FIU overview" : "My data requests"}</h1><p>{isDataView ? "Read-only access is limited to the active consent window." : isRequestDetailView ? "Review the request, consent record, and delivery status." : activeSection === "dashboard" ? "Track consent decisions and financial data delivery to your institution." : "Review request status, consent records, and delivered results."}</p></div>
                <div className="flex gap-2">{(activeSection === "dashboard" || (!isDataView && !isRequestDetailView)) && <button onClick={loadRequests} className="fiu-refresh-button" aria-label="Refresh requests"><FiRefreshCw /> Refresh</button>}{isRequestDetailView && <button onClick={loadRequests} className="fiu-refresh-button" aria-label="Refresh request"><FiRefreshCw /> Refresh</button>}{isDataView && <button onClick={() => navigate(`/fiu/requests/${encodeURIComponent(dataRequestId)}`)} className="fiu-refresh-button">Request details</button>}{!isDataView && !isRequestDetailView && <button className="fiu-new-request-button" onClick={() => navigate("/fiu/applications")}><span className="inline-flex items-center gap-2"><FiBriefcase /> Review applications</span></button>}</div>
            </div>
            {activeSection === "dashboard" && <div className="fiu-stat-grid">{stats.map(([label, value, Icon, tone]) => <div className={`fiu-stat-card ${tone}`} key={label}><span className="fiu-stat-icon"><Icon /></span><div><span>{label}</span><strong>{loading ? "—" : value}</strong></div></div>)}</div>}
            {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

            {activeSection === "dashboard" && <StatusOverview title="Request status" rows={requests} />}
            {activeSection === "dashboard" ? <section className={`${panel} fiu-recent-panel`}><div className="fiu-section-heading"><div><p className="fiu-eyebrow">LATEST ACTIVITY</p><h2>Recent requests</h2><p>Requests and delivery updates for {session?.institutionId || "your institution"}.</p></div><button type="button" onClick={() => navigate("/fiu/requests")} className="fiu-link-button">View all requests <FiArrowRight /></button></div>
                {loading ? <p className="fiu-empty-state">Loading requests…</p> : recentRequests.length === 0 ? <div className="fiu-dashboard-empty"><span><FiFileText /></span><h3>No requests yet</h3><p>Review a loan application first. Sent consent requests will appear here.</p><button className="fiu-new-request-button" onClick={() => navigate("/fiu/applications")}><FiBriefcase /> Review applications</button></div> : <div className="fiu-recent-list">{recentRequests.map((request) => <button key={request.requestId} type="button" onClick={() => openRequest(request)} className="fiu-recent-row"><span className="fiu-request-mark"><FiActivity /></span><span className="fiu-recent-main"><strong>{request.requestId}</strong><small>{request.purpose || "Data request"} <i>·</i> {request.fipId || "Customer choice"} <i>·</i> {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}</small></span><Status value={request.status} /><FiArrowRight className="fiu-row-arrow" /></button>)}</div>}
                {recentRequests.length > 0 && <div className="fiu-note"><span>Consent decisions and account selection remain with the AA user.</span><span>Financial report is available from each completed request.</span></div>}
            </section> : isRequestDetailView ? <RequestDetails selected={selected?.requestId === dataRequestId ? selected : null} consent={consent} auditEvents={auditEvents} onBack={() => navigate("/fiu/requests")} onViewData={() => navigate(`/fiu/requests/${encodeURIComponent(dataRequestId)}/data`)} /> : isDataView ? selected?.requestId === dataRequestId ? <section className={`${panel} fiu-full-data-page`}><header className="fiu-full-data-header"><div><p className="fiu-eyebrow">REQUEST {selected.requestId}</p><h2>{selected.purpose || "Authorized data delivery"}</h2><p>{selected.fipId || "Financial information provider"} <span>·</span> {selected.fromDate ? formatDataDate(selected.fromDate) : "—"} to {selected.toDate ? formatDataDate(selected.toDate) : "—"}</p></div><Status value={selected.status} /></header>{selected.status !== "DATA_RECEIVED" ? <p className="fiu-empty-state">Delivered data is available after successful fulfillment. Current request status: {String(selected.status || "UNKNOWN").replaceAll("_", " ")}.</p> : <FinancialReport key={selected.requestId} request={selected} />}</section> : <div className={`${panel} fiu-full-data-page`}><p className="fiu-empty-state">{loading ? "Loading request…" : error || "Request not found."}</p></div> : <section className={`${panel} fiu-queue-panel overflow-hidden`}><div className="fiu-section-heading"><div><p className="fiu-eyebrow">REQUESTS & DELIVERY</p><h2>Request queue</h2><p>Consent and delivery updates are read from the AA service.</p></div><select aria-label="Filter by request status" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={filter} onChange={e => setFilter(e.target.value)}>
                    <option value="ALL">All statuses</option>
                    {["PENDING_CONSENT", "CONSENT_APPROVED", "DATA_REQUESTED", "DATA_RECEIVED", "FULFILLMENT_FAILED", "REJECTED", "REVOKED", "EXPIRED"].map(value => <option key={value} value={value}>{value.replaceAll("_", " ").toLowerCase()}</option>)}
                </select><input value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search requests" aria-label="Search requests" /></div>
                {loading ? <p className="fiu-empty-state">Loading requests…</p> : visibleRequests.length === 0 ? <p className="fiu-empty-state">{requests.length ? "No requests match your search." : "No requests yet. Open Applications to review a loan."}</p> : <div className="fiu-table-wrap"><table className="fiu-request-table text-left text-sm"><colgroup><col className="request-col" /><col className="purpose-col" /><col className="fip-col" /><col className="created-col" /><col className="status-col" /><col className="action-col" /></colgroup><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Request</th><th className="px-4 py-3">Purpose</th><th className="px-4 py-3">FIP</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Details</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleRequests.map((request) => <tr key={request.requestId} className="fiu-table-row"><td className="request-id-cell px-4 py-4 font-semibold">{request.requestId}</td><td className="purpose-cell px-4 py-4">{request.purpose || "—"}</td><td className="fip-cell px-4 py-4 text-slate-600">{request.fipId || "Customer choice"}</td><td className="created-cell px-4 py-4 text-slate-500">{request.createdAt ? new Date(request.createdAt).toLocaleDateString("en-IN") : "—"}</td><td className="status-cell px-4 py-4"><Status value={request.status} /></td><td className="px-4 py-4"><button type="button" className="fiu-row-detail-button" onClick={() => openRequest(request)}>View details <FiArrowRight /></button></td></tr>)}</tbody></table></div>}
            </section>}
            {(isDataView || isRequestDetailView) && <p className="mt-5 text-xs leading-5 text-slate-500">Consent decisions and account selection remain with the AA user. This view shows only request status and data authorized for this institution.</p>}
        </main>
    </PortalShell>;
}
