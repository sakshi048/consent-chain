import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FiActivity, FiArrowRight, FiCheckCircle, FiClock, FiFileText, FiPlus, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import "./FiuDashboard.css";

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const labels = { PENDING_CONSENT: "Waiting for AA decision", CONSENT_APPROVED: "Approved · awaiting account selection", DATA_REQUESTED: "Fulfillment in progress", DATA_RECEIVED: "Data delivered", FULFILLMENT_FAILED: "Delivery failed", REJECTED: "Rejected" };
    const text = labels[value] || String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = ["DATA_RECEIVED", "ACTIVE", "CONSENT_APPROVED"].includes(value)
        ? "bg-emerald-100 text-emerald-800"
        : ["REJECTED", "REVOKED", "FULFILLMENT_FAILED"].includes(value) ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
}

function RequestDetails({ selected, consent, auditEvents, result, resultUnavailable }) {
    if (!selected) return <aside className={`${panel} fiu-details-card p-5`}><h2 className="mb-3 text-lg font-semibold">Request details</h2><p className="text-sm text-slate-500">Select a request to review consent, delivery, and audit details.</p></aside>;
    return <aside className={`${panel} fiu-details-card p-5`}>
        <p className="fiu-eyebrow">REQUEST RECORD</p><h2 className="mb-4 text-lg font-semibold">Request details</h2>
        <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-4"><span className="text-slate-500">Request ID</span><strong>{selected.requestId}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Request status</span><Status value={selected.status} /></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">FIP</span><strong>{selected.fipId || "—"}</strong></div>
            <div><span className="text-slate-500">Purpose</span><p className="mt-1">{selected.purpose || "—"}</p></div>
            <div><span className="text-slate-500">Requested scopes</span><p className="mt-1">{Array.isArray(selected.dataScopes) ? selected.dataScopes.join(", ") : selected.dataScopes || "—"}</p></div>
            <div><span className="text-slate-500">Requested data period</span><p className="mt-1">{selected.fromDate ? new Date(`${selected.fromDate}T00:00:00`).toLocaleDateString() : "—"} – {selected.toDate ? new Date(`${selected.toDate}T00:00:00`).toLocaleDateString() : "—"}</p></div>
            <div className="flex justify-between gap-4"><span className="text-slate-500">Consent ID</span><strong>{selected.consentId || "Pending AA decision"}</strong></div>
            {consent && <>
                <div className="flex justify-between gap-4"><span className="text-slate-500">Consent status</span><Status value={consent.status} /></div>
                <div className="flex justify-between gap-4"><span className="text-slate-500">Consent expires</span><strong>{consent.expiresAt ? new Date(consent.expiresAt).toLocaleDateString() : "—"}</strong></div>
            </>}
            <div className="flex justify-between gap-4"><span className="text-slate-500">Created</span><strong>{selected.createdAt ? new Date(selected.createdAt).toLocaleString() : "—"}</strong></div>
            {selected.lastError && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><strong>Latest delivery issue</strong><p className="mt-1">{selected.lastError}</p></div>}
            {selected.consentId && <div className="border-t border-slate-200 pt-3"><h3 className="mb-2 font-semibold">Consent audit trail</h3>{auditEvents.length ? <div className="space-y-3">{auditEvents.map((event, index) => <div key={`${event.eventType}-${index}`} className="rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{event.eventType}</strong><Status value={event.status} /></div><p className="mt-1 text-xs text-slate-500">{event.recordedAt ? new Date(event.recordedAt).toLocaleString() : "—"}</p><p className="mt-1 break-all text-xs">Transaction: {event.transactionHash || "—"}</p><p className="mt-1 text-xs font-semibold">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p><p className="mt-1 text-xs text-slate-600">{event.message}</p></div>)}</div> : <p className="text-slate-500">No audit events are available yet.</p>}</div>}
            {selected.status === "DATA_RECEIVED" && <div className="border-t border-slate-200 pt-3"><h3 className="mb-2 font-semibold">Delivered financial data</h3>{resultUnavailable ? <p className="text-amber-700">The AA service has not made the delivered result available.</p> : result ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs">{typeof result === "string" ? result : JSON.stringify(result, null, 2)}</pre> : <p className="text-slate-500">Loading delivered result…</p>}</div>}
        </div>
    </aside>;
}

export default function FiuDashboard() {
    const navigate = useNavigate();
    const location = useLocation();
    const session = getSession();
    const [requests, setRequests] = useState([]);
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [result, setResult] = useState(null);
    const [resultUnavailable, setResultUnavailable] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    const activeSection = location.pathname === "/fiu/requests" ? "requests" : "dashboard";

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
    const visibleRequests = useMemo(() => requests.filter((r) => `${r.requestId} ${r.purpose} ${r.fipId} ${r.status}`.toLowerCase().includes(query.toLowerCase())), [requests, query]);

    const openRequest = useCallback(async (request) => {
        navigate(`/fiu/requests?requestId=${encodeURIComponent(request.requestId)}`);
        setSelected(request); setConsent(null); setAuditEvents([]); setResult(null); setResultUnavailable(false); setError("");
        try {
            const current = await api("aa", `/aa/data-requests/${encodeURIComponent(request.requestId)}`);
            setSelected(current);
            if (current.consentId) {
                try { setConsent(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}`)); } catch { /* Keep the request details visible if consent lookup is temporarily unavailable. */ }
                try { setAuditEvents(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}/blockchain-audit`)); } catch { setAuditEvents([]); }
            }
            if (current.status === "DATA_RECEIVED") {
                try {
                    const data = await api("aa", `/aa/data-requests/${encodeURIComponent(current.requestId)}/result`);
                    let payload = data?.responseData;
                    if (typeof payload === "string") { try { payload = JSON.parse(payload); } catch { /* Show stored text if the payload is not JSON. */ } }
                    setResult(payload);
                } catch { setResultUnavailable(true); }
            }
        } catch (e) { setError(e.message); }
    }, [navigate]);

    useEffect(() => {
        if (activeSection !== "requests" || loading) return;
        const requestId = new URLSearchParams(location.search).get("requestId");
        const request = requests.find((item) => item.requestId === requestId);
        if (request && selected?.requestId !== request.requestId) openRequest(request);
    }, [activeSection, loading, location.search, openRequest, requests, selected?.requestId]);

    const stats = [["All requests", counts.total, FiActivity, "awaiting"], ["Waiting for consent", counts.waiting, FiClock, "awaiting"], ["Approved", counts.approved, FiCheckCircle, "complete"], ["Data delivered", counts.received, FiArrowRight, "working"]];
    const navItems = [
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fiu/dashboard" },
        { key: "requests", label: "My requests", iconName: "requests", count: counts.waiting, href: "/fiu/requests" },
    ];

    return <PortalShell role="FIU" active={activeSection} pageTitle={activeSection === "dashboard" ? "Dashboard" : "My requests"} showRefreshButton={false} navItems={navItems}>
        <main className="role-dashboard fiu-dashboard mx-auto max-w-7xl px-5 py-8">
            <div className="fiu-page-heading">
                <div><p className="fiu-eyebrow">{session?.institutionId || "FINANCIAL INFORMATION USER"} · OPERATIONS</p><h1>{activeSection === "dashboard" ? "FIU overview" : "My data requests"}</h1><p>{activeSection === "dashboard" ? "Track consent decisions and financial data delivery to your institution." : "Review request status, consent records, and delivered results."}</p></div>
                <div className="flex gap-2"><button onClick={loadRequests} className="fiu-refresh-button" aria-label="Refresh requests"><FiRefreshCw /> Refresh</button><button className="fiu-new-request-button" onClick={() => navigate("/fiu/requests/new")}><span className="inline-flex items-center gap-2"><FiPlus /> New request</span></button></div>
            </div>
            <div className="fiu-stat-grid">{stats.map(([label, value, Icon, tone]) => <div className={`fiu-stat-card ${tone}`} key={label}><span className="fiu-stat-icon"><Icon /></span><div><span>{label}</span><strong>{loading ? "—" : value}</strong></div></div>)}</div>
            {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

            {activeSection === "dashboard" ? <section className={`${panel} fiu-recent-panel`}><div className="fiu-section-heading"><div><p className="fiu-eyebrow">LATEST ACTIVITY</p><h2>Recent requests</h2><p>Requests and delivery updates for {session?.institutionId || "your institution"}.</p></div><button type="button" onClick={() => navigate("/fiu/requests")} className="fiu-link-button">View all requests <FiArrowRight /></button></div>
                {loading ? <p className="fiu-empty-state">Loading requests…</p> : recentRequests.length === 0 ? <div className="fiu-dashboard-empty"><span><FiFileText /></span><h3>No requests yet</h3><p>Create a request to begin. It will appear here after submission.</p><button className="fiu-new-request-button" onClick={() => navigate("/fiu/requests/new")}><FiPlus /> Create request</button></div> : <div className="fiu-recent-list">{recentRequests.map((request) => <button key={request.requestId} type="button" onClick={() => openRequest(request)} className="fiu-recent-row"><span className="fiu-request-mark"><FiActivity /></span><span className="fiu-recent-main"><strong>{request.requestId}</strong><small>{request.purpose || "Data request"} <i>·</i> {request.fipId || "FIP not selected"} <i>·</i> {request.createdAt ? new Date(request.createdAt).toLocaleDateString() : ""}</small></span><Status value={request.status} /><FiArrowRight className="fiu-row-arrow" /></button>)}</div>}
                {recentRequests.length > 0 && <div className="fiu-note"><span>Consent decisions and account selection remain with the AA user.</span><span>Delivered financial data is available from each completed request.</span></div>}
            </section> : <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
                <section className={`${panel} fiu-queue-panel overflow-hidden`}><div className="fiu-section-heading"><div><p className="fiu-eyebrow">REQUESTS & DELIVERY</p><h2>Request queue</h2><p>Consent and delivery updates are read from the AA service.</p></div><input value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search requests" aria-label="Search requests" /></div>
                    {loading ? <p className="p-6 text-sm text-slate-500">Loading requests…</p> : visibleRequests.length === 0 ? <p className="fiu-empty-state">{requests.length ? "No requests match your search." : "No requests yet. Use New request to start."}</p> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Request</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">FIP</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleRequests.map((r) => <tr key={r.requestId} className={`fiu-table-row cursor-pointer ${selected?.requestId === r.requestId ? "is-selected" : ""}`} onClick={() => openRequest(r)}><td className="px-5 py-4 font-semibold">{r.requestId}</td><td className="px-5 py-4">{r.purpose || "—"}</td><td className="px-5 py-4 text-slate-600">{r.fipId || "—"}</td><td className="px-5 py-4 text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : "—"}</td><td className="px-5 py-4"><Status value={r.status} /></td></tr>)}</tbody></table></div>}
                </section>
                <div className="space-y-5">
                    <RequestDetails selected={selected} consent={consent} auditEvents={auditEvents} result={result} resultUnavailable={resultUnavailable} />
                </div>
            </div>}
            <p className="mt-5 text-xs leading-5 text-slate-500">Requests and consent status are read from the AA service. The AA user decides whether to approve and which linked account to use. Financial data appears here only after successful fulfillment.</p>
        </main>
    </PortalShell>;
}
