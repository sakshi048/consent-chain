import useRequestDetail from "./useRequestDetail";
import PortalArt from "../components/layout/PortalArt";
import RecordId from "../components/RecordId";
import ConsentTimeline from "../components/ConsentTimeline";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FiPause, FiPlay, FiActivity, FiAlertTriangle, FiArrowRight, FiCheckCircle, FiClock, FiFileText, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";
import "./FipDashboard.css";

const backgrounds = [
    "Waves", "Digital Circuit", "Mesh Grid", "Aurora Gradient",
    "Data Streams", "Blockchain Nodes", "Security Radar", "None",
];

const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";

function Status({ value }) {
    const labels = { CONSENT_APPROVED: "Consent approved", DATA_REQUESTED: "In fulfillment", DATA_RECEIVED: "Data delivered", FULFILLMENT_FAILED: "Delivery failed", PENDING_CONSENT: "Waiting for consent", REJECTED: "Rejected", ACTIVE: "Active", REVOKED: "Revoked", EXPIRED: "Expired" };
    const text = labels[value] || String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = ["DATA_RECEIVED", "ACTIVE", "CONSENT_APPROVED"].includes(value)
        ? "fip-approved"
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

function priority(row) {
    if (row.status === "CONSENT_APPROVED" && row.bankReview !== "VERIFIED") return 0;
    return row.status === "FULFILLMENT_FAILED" ? 1 : 2;
}

function stage(row) {
    if (priority(row) === 0) return row.bankReview === "HOLD" ? "On hold" : "Verify account";
    if (row.status === "CONSENT_APPROVED") return "Awaiting customer release";
    return null;
}

const steps = ["Consent", "Bank review", "Release", "Delivery"];


function progress(row) {
    if (row.status === "CONSENT_APPROVED") return row.bankReview === "VERIFIED" ? 2 : 1;
    if (row.status === "DATA_REQUESTED") return 3;
    if (row.status === "DATA_RECEIVED") return 4;
    return row.status === "PENDING_CONSENT" ? 0 : -1;
}

function Lifecycle({ row }) {
    const current = progress(row);
    if (current < 0) return <div className="cycle-stop"><Status value={row.status} /></div>;
    return <ol className="bank-cycle" aria-label="Consent to delivery">
        {steps.map((step, i) => <li key={step} className={i < current ? "done" : ""}
            aria-current={i === current ? "step" : undefined}>
            <span>{i < current ? <FiCheckCircle aria-label="Complete" /> : i+1}</span>{step}
        </li>)}
    </ol>;
}

function readPreference(key, fallback) {
    try { return localStorage.getItem(key) || fallback; }
    catch { return fallback; }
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
    return <section className="verification-panel">
        <h3 className="font-semibold">Account verification · {request.bankReview || "Pending"}</h3>
        {request.bankReviewedAt && <p>{date(request.bankReviewedAt,true)}</p>}
        {request.status === "CONSENT_APPROVED" && request.bankReview !== "VERIFIED" &&
            <><p className="text-sm my-3">Check the purpose, dates and scopes before verifying the account link. Only the customer can release records.</p>
            <div className="flex gap-2 flex-wrap">
                {!request.bankReview && <button disabled={busy} className="cc-btn danger" onClick={() => review("HOLD")}>Place on hold</button>}
                <button disabled={busy} className="cc-btn primary" onClick={() => review("VERIFIED")}>Verify account</button>
            </div></>}
        {error && <p role="alert">{error}</p>}
    </section>;
}

function RequestDetails({ selected, consent, auditEvents, onReviewed }) {
    if (!selected) return <section className={`${panel} fip-detail-card`}><p className="fip-empty-state">Loading request details…</p></section>;
    const scopes = Array.isArray(consent?.dataScopes) ? consent.dataScopes.join(", ") : Array.isArray(selected.dataScopes) ? selected.dataScopes.join(", ") : selected.dataScopes || "—";
    return <div className="fip-request-detail-page">
        <div className="fip-detail-grid">
            <div className="review-column">
                <section className={`${panel} fip-detail-card`}>
                    <header className="review-title">
                        <div><span>Requested by {selected.fiuId || "—"}</span>
                            <h2>{consent?.purpose || selected.purpose || "Financial data request"}</h2>
                        </div>
                        <Status value={selected.status} />
                    </header>
                    <Lifecycle row={selected} />
                    <dl className="fip-detail-fields">
                        <div><dt>Authorized scopes</dt><dd>{scopes}</dd></div>
                        <div><dt>Requested data period</dt><dd>{date(consent?.fromDate || selected.fromDate)} – {date(consent?.toDate || selected.toDate)}</dd></div>
                        <div><dt>Request created</dt><dd>{date(selected.createdAt, true)}</dd></div>
                        <div><dt>Delivery attempts</dt><dd>{selected.fulfillmentAttempts || 0}</dd></div>
                        <div><dt>Request ID</dt><dd><RecordId value={selected.requestId} /></dd></div>
                        <div><dt>Consent ID</dt><dd><RecordId value={selected.consentId} /></dd></div>
                {selected.lastError && <div className="fip-detail-error" role="alert"><dt>Latest delivery exception</dt><dd>{selected.lastError}</dd></div>}
                    </dl>
                </section>
                {(selected.bankReview || selected.status === "CONSENT_APPROVED") && <BankReview key={selected.requestId} request={selected} onReviewed={onReviewed} />}
            </div>
            <section className={`${panel} fip-detail-card`}><header><h3>Consent & audit</h3></header><dl className="fip-detail-fields">
                <div><dt>Consent status</dt><dd>{consent ? <Status value={consent.status} /> : "—"}</dd></div>
                <div><dt>Consent expires</dt><dd>{date(consent?.expiresAt)}</dd></div>
            </dl>
                {selected.consentId && <ConsentTimeline key={selected.consentId} consentId={selected.consentId} />}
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
    const [loading, setLoading] = useState(true);
    const [listError, setError] = useState("");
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

    const [paused, setPaused] = useState(() => readPreference("fip-paused", "false") === "true");
    const [art, setArt] = useState(() => {
        const saved = readPreference("fip-background", "Mesh Grid");
        const migrated = { Orbit: "Security Radar", Aurora: "Aurora Gradient", Still: "None" }[saved] || saved;
        return backgrounds.includes(migrated) ? migrated : "Mesh Grid";
    });
    const [lane, setLane] = useState("All");
    useEffect(() => {
        try {
            localStorage.setItem("fip-background", art);
            localStorage.setItem("fip-paused", String(paused));
        } catch { /* Preferences remain available in memory. */ }
    }, [art, paused]);
    const [focusedId, setFocusedId] = useState(null);
    const ordered = useMemo(() => [...requests].sort((a, b) =>
        priority(a) - priority(b) || Date.parse(b.createdAt || 0) - Date.parse(a.createdAt || 0)), [requests]);
    const focused = ordered.find(row => row.requestId === focusedId) || ordered[0];
    const matches = useMemo(() => ordered.filter((request) => {
        const matchesQuery = `${request.requestId} ${request.purpose} ${request.fiuId || ""} ${request.consentId} ${request.status}`.toLowerCase().includes(query.toLowerCase());
        return matchesQuery && (statusFilter === "ALL" || request.status === statusFilter);
    }), [ordered, query, statusFilter]);
    const lanes = {
        All: matches,
        "Bank review": matches.filter(row => progress(row) === 1),
        "Customer release": matches.filter(row => progress(row) === 2),
        Delivery: matches.filter(row => progress(row) === 3),
        Delivered: matches.filter(row => progress(row) === 4),
        Exceptions: matches.filter(row => row.status === "FULFILLMENT_FAILED"),
    };
    const visibleRequests = lanes[lane];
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

    const openRequest = row => navigate("/fip/requests/" + encodeURIComponent(row.requestId));
    const { selected, setSelected, consent, auditEvents, error: detailError, refresh } = useRequestDetail(requestId);
    const error = requestId ? detailError : listError;

    const navItems = [
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fip/dashboard" },
        { key: "requests", label: "Consent requests", iconName: "requests", href: "/fip/requests" },
    ];
    const title = isDetailView ? "Request details" : activeSection === "dashboard" ? "Dashboard" : "Consent requests";

    return <PortalShell role="FIP" active={activeSection} pageTitle={title} showRefreshButton={false} compactNav navItems={navItems}>
        <main aria-label={session?.institutionId} className="role-dashboard fip-dashboard mx-auto max-w-7xl px-5 py-8">
            <PortalArt styleName={art} paused={paused} />
            <div className="fip-page-heading">
                <div><h1>{isDetailView ? "Request details" : activeSection === "dashboard" ? `${session?.institutionId || "Bank"} · Consent operations` : "Consent request queue"}</h1>
                    <p>{isDetailView ? "Review consent, account verification and delivery." : activeSection === "dashboard" ? "Review account verification and track financial data delivery." : "Track consent, bank review, customer release and delivery."}</p></div>
                <div className="fip-page-actions">
                    <select className="art-choice" aria-label="Background style" value={art} onChange={event => setArt(event.target.value)}>
                        {backgrounds.map(name => <option key={name}>{name}</option>)}
                    </select>
                    {art !== "None" && <button type="button" className="motion-switch"
                        title={paused ? "Play background animation" : "Pause background animation"}
                        aria-label={paused ? "Play background animation" : "Pause background animation"}
                        onClick={() => setPaused(value => !value)}>{paused ? <FiPlay /> : <FiPause />}</button>}
                    {isDetailView && <button type="button" onClick={() => navigate("/fip/requests")} className="fip-refresh-button">← Request queue</button>}<button onClick={() => { loadRequests(); if (isDetailView) refresh(); }} className="fip-refresh-button"><FiRefreshCw /> Refresh</button></div>
            </div>
            {activeSection === "dashboard" && <div className={`fip-stat-grid count-${stats.length}`}>{stats.map(([label, value, Icon, tone]) => <div className={`fip-stat-card ${tone}`} key={label}><span className="fip-stat-icon"><Icon /></span><div><span>{label}</span><strong>{loading ? "—" : value}</strong></div></div>)}</div>}
            {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

            {activeSection === "dashboard" ? <div className={ordered.length === 1 ? "bank-desk single" : "bank-desk"}>
                <section className="bank-inbox">
                    <header><h2>Request inbox</h2>
                        <button type="button" onClick={() => navigate("/fip/requests")}>All requests ({requests.length}) <FiArrowRight /></button>
                    </header>
                    {loading ? <p className="fip-empty-state">Loading requests…</p> : !ordered.length ?
                        <p className="fip-empty-state"><FiFileText /> No requests routed to this bank yet.</p> :
                        ordered.length > 1 && ordered.slice(0, 6).map(row => <button key={row.requestId} type="button"
                            className="bank-item" aria-pressed={focused === row} onClick={() => setFocusedId(row.requestId)}>
                            <span className="bank-monogram">{row.fiuId?.slice(0,2) || <FiFileText />}</span>
                            <span><strong>{row.purpose || "Data request"}</strong>
                                <small>{row.fiuId || "Institution unavailable"} · {date(row.createdAt)}</small>
                                <small title={row.requestId}>{row.requestId}</small></span>
                            {stage(row) ? <span className="bank-stage">{stage(row)}</span> : <Status value={row.status} />}
                        </button>)}
                </section>
                {focused && !loading && <aside className="bank-preview" aria-label="Selected request" aria-live="polite">
                    <header><span>{focused.fiuId || "Requesting institution unavailable"}</span>
                        <h2>{focused.purpose || "Data request"}</h2><Status value={focused.status} /></header>
                    <dl>
                        <div className="cycle-wrap"><dt className="sr-only">Progress</dt><dd><Lifecycle row={focused} /></dd></div>
                        <div><dt>Bank review</dt><dd>{focused.bankReview || (priority(focused) === 0 ? "Pending verification" : "—")}</dd></div>
                        <div><dt>Requested data</dt><dd>{[focused.dataScopes].flat().filter(Boolean).join(", ").replaceAll("_", " ") || "—"}</dd></div>
                        <div><dt>Data period</dt><dd>{date(focused.fromDate)} – {date(focused.toDate)}</dd></div>
                        <div><dt>Requested on</dt><dd>{date(focused.createdAt,true)}</dd></div>
                        <div><dt>Consent ID</dt><dd><RecordId value={focused.consentId} /></dd></div>
                        <div><dt>Request ID</dt><dd><RecordId value={focused.requestId} /></dd></div>
                        {focused.fulfillmentAttempts > 0 && <div><dt>Delivery attempts</dt><dd>{focused.fulfillmentAttempts}</dd></div>}
                    </dl>
                    <button type="button" onClick={() => openRequest(focused)}>
                        {priority(focused) === 0 ? "Review account" : priority(focused) === 1 ? "Review delivery failure" : "View request details"} <FiArrowRight />
                    </button>
                </aside>}
            </div> : isDetailView ? error && !selected ? null : <RequestDetails onReviewed={row => { setSelected(row); setRequests(prev => prev.map(r => r.requestId === row.requestId ? row : r)); }} selected={selected?.requestId === requestId ? selected : null} consent={consent} auditEvents={auditEvents} /> : <section className={`${panel} fip-queue-panel overflow-hidden`}>
                <div className="fip-section-heading"><div><h2>{visibleRequests.length} {visibleRequests.length === 1 ? "request" : "requests"}</h2></div><div className="fip-queue-tools"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter requests by status"><option value="ALL">All statuses</option><option value="CONSENT_APPROVED">Approved</option><option value="DATA_REQUESTED">In fulfillment</option><option value="DATA_RECEIVED">Data delivered</option><option value="FULFILLMENT_FAILED">Delivery failed</option><option value="REVOKED">Revoked</option></select><input value={query} onChange={(event) => setQuery(event.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" placeholder="FIU, purpose or ID" aria-label="Search requests" /></div></div>
                <div className="bank-lanes" role="group" aria-label="Filter by workflow stage">
                    {Object.entries(lanes).map(([key, rows]) => <button key={key} type="button"
                        aria-pressed={lane === key} onClick={() => setLane(key)}>{key} <span>{rows.length}</span></button>)}
                </div>
                {loading ? <p className="fip-empty-state">Loading requests…</p> : !visibleRequests.length ?
                    <div className="fip-empty-state">{requests.length ? <>No matches. <button type="button" onClick={() => {
                        setQuery(""); setLane("All"); setStatusFilter("ALL");
                    }}>Clear filters</button></> : "No requests yet."}</div> :
                    visibleRequests.map(row => <article className="cycle-row" key={row.requestId}>
                        <div className="cycle-summary">
                            <small>{row.fiuId || "Unknown FIU"} · {date(row.createdAt)}</small>
                            <h3>{row.purpose || "Data request"}</h3>
                            <RecordId value={row.requestId} />
                        </div>
                        <div className="cycle-center">
                            <Lifecycle row={row} />
                            <div className="cycle-consent"><span>Consent ID</span><RecordId value={row.consentId} /></div>
                        </div>
                        <div className="cycle-action">
                            {progress(row) >= 0 && <Status value={row.status} />}
                            <button type="button" onClick={() => openRequest(row)}>
                                {priority(row) === 0 ? row.bankReview === "HOLD" ? "Review hold" : "Review account" : "View details"} <FiArrowRight />
                            </button>
                        </div>
                    </article>)}
            </section>}
        </main>
    </PortalShell>;
}
