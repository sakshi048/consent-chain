import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { clearSession, getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const text = String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = value === "DATA_RECEIVED" || value === "ACTIVE" || value === "CONSENT_APPROVED"
        ? "bg-emerald-100 text-emerald-800"
        : value === "REJECTED" || value === "REVOKED" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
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

    const goToSection = (section, target) => {
        setActiveSection(section);
        document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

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
    const counts = useMemo(() => ({
        incoming: requests.filter((r) => r.status === "CONSENT_APPROVED").length,
        active: requests.filter((r) => r.status === "DATA_REQUESTED").length,
        received: requests.filter((r) => r.status === "DATA_RECEIVED").length,
        exceptions: requests.filter((r) => r.status === "FULFILLMENT_FAILED").length,
    }), [requests]);

    const openRequest = async (request) => {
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

    return (
        <PortalShell role="FIP" active={activeSection} showRefreshButton={false} navItems={[
            { key: "dashboard", label: "Dashboard", iconName: "dashboard", onClick: () => goToSection("dashboard", "top") },
            { key: "requests", label: "Consent requests", iconName: "requests", onClick: () => goToSection("requests", "requests") },
        ]}>
            <main id="top" className="role-dashboard fip-dashboard mx-auto max-w-7xl px-5 py-8">
                <div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-bold tracking-tight">FIP dashboard</h1><p className="mt-1 text-slate-600">Review data requests and the consent state registered for your institution.</p></div><button onClick={loadRequests} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold"><FiRefreshCw /> Refresh</button></div>
                <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Approved · awaiting fulfillment", counts.incoming], ["In fulfillment", counts.active], ["Data received", counts.received], ["Exceptions", counts.exceptions]].map(([label, value]) => <div className={`${panel} p-4`} key={label}><div className="text-sm text-slate-500">{label}</div><div className="mt-1 text-2xl font-bold">{loading ? "—" : value}</div></div>)}</div>
                {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <section id="requests" className={`${panel} overflow-hidden`}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Data requests</h2><input value={query} onChange={(e) => setQuery(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="Search requests" aria-label="Search requests" /></div>
                        {loading ? <p className="p-6 text-sm text-slate-500">Loading requests…</p> : visibleRequests.length === 0 ? <p className="p-6 text-sm text-slate-500">No data requests are available.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Request</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">Consent ID</th><th className="px-5 py-3">Requested</th><th className="px-5 py-3">Request status</th></tr></thead><tbody className="divide-y divide-slate-100">{visibleRequests.map((r) => <tr key={r.requestId} className="cursor-pointer hover:bg-teal-50/50" onClick={() => openRequest(r)}><td className="px-5 py-4 font-semibold text-teal-800">{r.requestId}</td><td className="px-5 py-4">{r.purpose}</td><td className="px-5 py-4 text-slate-600">{r.consentId || "—"}</td><td className="px-5 py-4 text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : "—"}</td><td className="px-5 py-4"><Status value={r.status} /></td></tr>)}</tbody></table></div>}
                    </section>
                    <aside className={`${panel} p-5`}><h2 className="mb-3 text-lg font-semibold">Request and consent details</h2>{!selected ? <p className="text-sm text-slate-500">Select a request to load its consent record.</p> : <div className="space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-slate-500">Request ID</span><strong>{selected.requestId}</strong></div><div className="flex justify-between gap-4"><span className="text-slate-500">Status</span><Status value={selected.status} /></div><div className="flex justify-between gap-4"><span className="text-slate-500">Consent ID</span><strong>{selected.consentId || "—"}</strong></div><div className="flex justify-between gap-4"><span className="text-slate-500">Delivery attempts</span><strong>{selected.fulfillmentAttempts || 0}</strong></div>{selected.lastError && <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><strong>Last exception</strong><p className="mt-1">{selected.lastError}</p></div>}{consent && <><div className="flex justify-between gap-4"><span className="text-slate-500">Consent status</span><Status value={consent.status} /></div><div><span className="text-slate-500">Purpose</span><p className="mt-1">{consent.purpose}</p></div><div><span className="text-slate-500">Authorized scopes</span><p className="mt-1">{Array.isArray(consent.dataScopes) ? consent.dataScopes.join(", ") : selected.dataScopes}</p></div><div className="flex justify-between gap-4"><span className="text-slate-500">Valid through</span><strong>{consent.expiresAt ? new Date(consent.expiresAt).toLocaleDateString() : "—"}</strong></div></>}{selected.consentId && <div className="border-t border-slate-200 pt-3"><h3 className="mb-2 font-semibold">Blockchain audit</h3>{auditEvents.length ? <div className="space-y-3">{auditEvents.map((event, index) => <div key={`${event.eventType}-${index}`} className="rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{event.eventType}</strong><Status value={event.status} /></div><p className="mt-1 text-xs text-slate-500">{event.recordedAt ? new Date(event.recordedAt).toLocaleString() : "—"}</p><p className="mt-1 break-all text-xs">Transaction: {event.transactionHash || "—"}</p><p className="mt-1 text-xs font-semibold">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p><p className="mt-1 text-xs text-slate-600">{event.message}</p></div>)}</div> : <p className="text-slate-500">No blockchain audit events are available yet.</p>}</div>}</div>}</aside>
                </div>
                <p className="mt-5 text-xs leading-5 text-slate-500">Request and consent records are read from the AA service using this signed-in FIP identity. The AA user controls consent approval or revocation; no consent decision is made from this portal.</p>
            </main>
        </PortalShell>
    );
}
