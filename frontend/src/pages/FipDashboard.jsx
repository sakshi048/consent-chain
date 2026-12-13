import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiActivity, FiAlertTriangle, FiArrowRight, FiCheckCircle, FiClock, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { clearSession, getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import "./FipDashboard.css";

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const labels = { CONSENT_APPROVED: "Approved · awaiting AA account selection", DATA_REQUESTED: "Fulfillment in progress", DATA_RECEIVED: "Data delivered", FULFILLMENT_FAILED: "Delivery failed", PENDING_CONSENT: "Waiting for AA decision", REJECTED: "Rejected" };
    const text = labels[value] || String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = value === "DATA_RECEIVED" || value === "ACTIVE" || value === "CONSENT_APPROVED"
        ? "bg-emerald-100 text-emerald-800"
        : value === "REJECTED" || value === "REVOKED" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
}

function RequestDetails({ selected, consent, auditEvents }) {
    if (!selected) {
        return <aside className={`${panel} p-5`}><h2 className="mb-3 text-lg font-semibold">Request details</h2><p className="text-sm text-slate-500">Select a request to review its consent and audit history.</p></aside>;
    }

    return <aside className={`${panel} p-5`}>
        <h2 className="mb-3 text-lg font-semibold">Request and consent details</h2>
        <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><span className="text-slate-500">Request ID</span><strong>{selected.requestId}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Request status</span><Status value={selected.status} /></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Consent ID</span><strong>{selected.consentId || "—"}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Delivery attempts</span><strong>{selected.fulfillmentAttempts || 0}</strong></div>
            {selected.lastError && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><strong>Latest exception</strong><p className="mt-1">{selected.lastError}</p></div>}
            {consent && <>
                <div className="flex justify-between gap-4"><span className="text-slate-500">Consent status</span><Status value={consent.status} /></div>
                <div><span className="text-slate-500">Purpose</span><p className="mt-1">{consent.purpose || selected.purpose || "—"}</p></div>
                <div><span className="text-slate-500">Authorized scopes</span><p className="mt-1">{Array.isArray(consent.dataScopes) ? consent.dataScopes.join(", ") : selected.dataScopes || "—"}</p></div>
                <div><span className="text-slate-500">Requested data period</span><p className="mt-1">{selected.fromDate ? new Date(`${selected.fromDate}T00:00:00`).toLocaleDateString() : "—"} – {selected.toDate ? new Date(`${selected.toDate}T00:00:00`).toLocaleDateString() : "—"}</p></div>
                <div className="flex justify-between gap-4"><span className="text-slate-500">Consent expires</span><strong>{consent.expiresAt ? new Date(consent.expiresAt).toLocaleDateString() : "—"}</strong></div>
            </>}
            {selected.consentId && <div className="border-t border-slate-200 pt-3">
                <h3 className="mb-2 font-semibold">Blockchain audit</h3>
                {auditEvents.length ? <div className="space-y-3">{auditEvents.map((event, index) => <div key={`${event.eventType}-${index}`} className="rounded-lg bg-slate-50 p-3">
                    <div className="flex flex-wrap justify-between gap-2"><strong>{event.eventType}</strong><Status value={event.status} /></div>
                    <p className="mt-1 text-xs text-slate-500">{event.recordedAt ? new Date(event.recordedAt).toLocaleString() : "—"}</p>
                    <p className="mt-1 break-all text-xs">Transaction: {event.transactionHash || "—"}</p>
                    <p className="mt-1 text-xs font-semibold">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p>
                    <p className="mt-1 text-xs text-slate-600">{event.message}</p>
                </div>)}</div> : <p className="text-slate-500">No blockchain audit events are available yet.</p>}
            </div>}
        </div>
    </aside>;
}

export default function FipDashboard() {
    const navigate = useNavigate();
    const session = getSession();
    const [requests, setRequests] = useState([]);
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const [activeSection, setActiveSection] = useState("dashboard");

    const loadRequests = useCallback(async () => {
        setError("");
        try {
            const data = await api("aa", "/aa/data-requests");
            setRequests(Array.isArray(data) ? data : []);
        } catch (e) { setError(e.message); }
        finally { setLoading(false); }
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(loadRequests, 0);
        return () => window.clearTimeout(timer);
    }, [loadRequests]);

    const visibleRequests = useMemo(() => requests.filter((request) =>
        `${request.requestId} ${request.purpose} ${request.status}`.toLowerCase().includes(query.toLowerCase())), [requests, query]);
    const recentRequests = useMemo(() => [...requests]
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .slice(0, 4), [requests]);
    const counts = useMemo(() => ({
        incoming: requests.filter((r) => r.status === "CONSENT_APPROVED").length,
        active: requests.filter((r) => r.status === "DATA_REQUESTED").length,
        received: requests.filter((r) => r.status === "DATA_RECEIVED").length,
        exceptions: requests.filter((r) => r.status === "FULFILLMENT_FAILED").length,
    }), [requests]);

    const openRequest = async (request) => {
        setActiveSection("requests");
        setSelected(request);
        setConsent(null);
        setAuditEvents([]);
        setError("");
        try {
            const current = await api("aa", `/aa/data-requests/${encodeURIComponent(request.requestId)}`);
            setSelected(current);
            if (current.consentId) {
                const detail = await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}`);
                setConsent(detail);
                try { setAuditEvents(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}/blockchain-audit`)); }
                catch { setAuditEvents([]); }
            }
        } catch (e) { setError(e.message); }
    };

    const logout = () => { clearSession(); navigate("/login", { replace: true }); };
    const stats = [
        ["Approved · awaiting AA account selection", counts.incoming, FiClock, "awaiting"],
        ["In fulfillment", counts.active, FiActivity, "working"],
        ["Data received", counts.received, FiCheckCircle, "complete"],
        ["Exceptions", counts.exceptions, FiAlertTriangle, "exception"],
    ];

    return (
        <PortalShell role="FIP" active={activeSection} pageTitle={activeSection === "dashboard" ? "Dashboard" : "Consent requests"} showRefreshButton={false} navItems={[
            { key: "dashboard", label: "Dashboard", iconName: "dashboard", onClick: () => setActiveSection("dashboard") },
            { key: "requests", label: "Consent requests", iconName: "requests", onClick: () => setActiveSection("requests") },
        ]}>
            <main className="role-dashboard fip-dashboard mx-auto max-w-7xl px-5 py-8">
                <div className="fip-page-heading">
                    <div><p className="fip-eyebrow">{session?.institutionId || "FINANCIAL INFORMATION PROVIDER"} · OPERATIONS</p><h1>{activeSection === "dashboard" ? "Institution overview" : "Consent request queue"}</h1>
                        <p>{activeSection === "dashboard" ? "A clear view of consent-authorized requests routed to your institution." : "Review consent terms and delivery status for each routed request."}</p></div>
                    <button onClick={loadRequests} className="fip-refresh-button"><FiRefreshCw /> Refresh</button>
                </div>
                <div className="fip-stat-grid">{stats.map(([label, value, Icon, tone]) => <div className={`fip-stat-card ${tone}`} key={label}><span className="fip-stat-icon"><Icon /></span><div><span>{label}</span><strong>{loading ? "—" : value}</strong></div></div>)}</div>
                {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

                {activeSection === "dashboard" ? <section className={`${panel} fip-recent-panel`}>
                    <div className="fip-section-heading"><div><p className="fip-eyebrow">LIVE WORKFLOW</p><h2>Recent requests</h2><p>Latest activity routed to {session?.institutionId || "your institution"}.</p></div>
                        <button type="button" onClick={() => setActiveSection("requests")} className="fip-link-button">View request queue <FiArrowRight /></button></div>
                    {loading ? <p className="fip-empty-state">Loading requests…</p> : recentRequests.length === 0 ? <p className="fip-empty-state">No consent-authorized requests have reached your institution yet.</p> : <div className="fip-recent-list">{recentRequests.map((request) => <button key={request.requestId} type="button" onClick={() => openRequest(request)} className="fip-recent-row">
                        <span className="fip-request-mark"><FiActivity /></span><span className="fip-recent-main"><strong>{request.requestId}</strong><small>{request.purpose || "Data request"} <i>·</i> {request.consentId || "Consent record pending"}</small></span><Status value={request.status} /><FiArrowRight className="fip-row-arrow" />
                    </button>)}</div>}
                    <div className="fip-note"><span>Consent decisions stay with the AA user.</span><span>FIP reviews authorized requests and delivery status.</span></div>
                </section> : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <section className={`${panel} fip-queue-panel overflow-hidden`}><div className="fip-section-heading"><div><p className="fip-eyebrow">REVIEW & TRACE</p><h2>Request queue</h2><p>Requests routed to this FIP with a consent record.</p></div><input value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search requests" aria-label="Search requests" /></div>
                        {loading ? <p className="p-6 text-sm text-slate-500">Loading requests…</p> : visibleRequests.length === 0 ? <p className="p-6 text-sm text-slate-500">No matching consent requests.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Request</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">Consent ID</th><th className="px-5 py-3">Requested</th><th className="px-5 py-3">Request status</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleRequests.map((r) => <tr key={r.requestId} className={`fip-table-row cursor-pointer ${selected?.requestId === r.requestId ? "is-selected" : ""}`} onClick={() => openRequest(r)}><td className="px-5 py-4 font-semibold text-teal-800">{r.requestId}</td><td className="px-5 py-4">{r.purpose || "—"}</td><td className="px-5 py-4 text-slate-600">{r.consentId || "—"}</td><td className="px-5 py-4 text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}</td><td className="px-5 py-4"><Status value={r.status} /></td></tr>)}</tbody></table></div>}
                    </section>
                    <RequestDetails selected={selected} consent={consent} auditEvents={auditEvents} />
                </div>}
                <p className="mt-5 text-xs leading-5 text-slate-500">FIP request data is read from the aggregator for this signed-in institution. The AA user controls consent approval or revocation; this portal does not make consent decisions.</p>
            </main>
        </PortalShell>
    );
}
