import { useLocation } from "react-router-dom";
import RecordId from "../components/RecordId";
import LoanJourney from "../components/LoanJourney";
import StatusOverview from "../components/StatusOverview";
import LoanDesk from "../components/LoanDesk";
import ConsentTimeline from "../components/ConsentTimeline";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FiActivity, FiAlertCircle, FiArrowRight, FiCheckCircle, FiClock, FiEye, FiFileText, FiLayers, FiLink2, FiShield, FiX, FiXCircle } from "react-icons/fi";
import { api } from "../api";
import { getSession, setSession } from "../session";
import PortalShell, { PortalTitle } from "../components/layout/PortalShell";
import UserMark from "../components/UserMark";
import { BankLogo } from "../components/BankBrand";
import { hasBankBrand, resolveBankBrand } from "../components/bankBrandUtils";
import "./AaDashboard.css";
import "./CustomerWorkspace.css";
import "./CustomerAccounts.css";

const panel = "rounded-xl border border-slate-200 bg-white shadow-sm";
const primaryButton = "inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50";

const date = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—";
const dateTime = (value) => value ? new Date(value).toLocaleString() : "—";
const REQUEST_STATUS_LABELS = {
    PENDING_CONSENT: "Waiting for your decision",
    REGISTRATION_FAILED: "Bank registration failed",
    REGISTERING: "Waiting for bank confirmation",
    CONSENT_APPROVED: "Consent approved",
    DATA_REQUESTED: "Data fulfillment in progress",
    DATA_RECEIVED: "Data delivered",
    FULFILLMENT_FAILED: "Delivery failed · retry available",
};
const stateText = (value) => REQUEST_STATUS_LABELS[value] || String(value || "UNKNOWN").replaceAll("_", " ");

function Status({ value }) {
    const tone = ["ACTIVE", "VERIFIED", "DATA_RECEIVED", "LINKED"].includes(value)
        ? "bg-emerald-100 text-emerald-800"
        : ["REJECTED", "REVOKED", "EXPIRED", "FAILED", "REGISTRATION_FAILED", "FULFILLMENT_FAILED"].includes(value)
            ? "bg-red-100 text-red-800"
            : "bg-amber-100 text-amber-800";
    return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{stateText(value)}</span>;
}

function ConsentTable({ rows, selectedId, onSelect, emptyMessage }) {
    if (!rows.length) return <div className="p-8 text-center text-sm text-slate-500"><FiFileText className="mx-auto mb-3 h-6 w-6 text-slate-400" />{emptyMessage}</div>;
    return <div className="customer-consent-table overflow-x-auto">
        <table className="aa-consents-table w-full table-fixed border-collapse text-left text-sm">
            <colgroup><col style={{ width: "20%" }} /><col style={{ width: "11%" }} /><col style={{ width: "27%" }} /><col style={{ width: "14%" }} /><col style={{ width: "13%" }} /><col style={{ width: "15%" }} /></colgroup>
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="whitespace-nowrap px-4 py-3">Consent ID</th><th className="whitespace-nowrap px-4 py-3">FIU</th><th className="whitespace-nowrap px-4 py-3">Purpose</th><th className="whitespace-nowrap px-4 py-3">Data through</th><th className="whitespace-nowrap px-4 py-3">Status</th><th className="whitespace-nowrap px-4 py-3">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
                {rows.map((consent) => <tr key={consent.consentId} tabIndex={0} onClick={() => onSelect(consent)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(consent); } }} className={`aa-consent-row transition-colors hover:bg-teal-50/60 ${selectedId === consent.consentId ? "is-selected" : ""}`}>
                    <td className="whitespace-nowrap px-4 py-3.5"><button type="button" className="aa-consent-id" onClick={(event) => { event.stopPropagation(); onSelect(consent); }}><span className="customer-id" title={consent.consentId}>{consent.consentId}</span><span>View details</span></button></td>
                    <td className="px-4 py-3.5">{consent.fiuId || "—"}</td>
                    <td className="aa-purpose-cell px-4 py-3.5" title={consent.purpose || "—"}>{consent.purpose || "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">{date(consent.toDate || consent.expiresAt)}</td>
                    <td className="px-4 py-3.5"><Status value={consent.status} /></td>
                    <td className="px-4 py-3.5"><button type="button" className="aa-table-action" aria-label={`View details for ${consent.consentId}`} title="View details" onClick={(event) => { event.stopPropagation(); onSelect(consent); }}><FiEye /></button></td>
                </tr>)}
            </tbody>
        </table>
    </div>;
}

function AuditTrailDialog({ consent, events, loading, error, onClose }) {
    if (!consent) return null;
    return <div className="aa-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
        <section className="aa-audit-dialog" role="dialog" aria-modal="true" aria-labelledby="audit-title">
            <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
                <div><p className="text-xs font-semibold uppercase tracking-wider text-teal-700">Consent activity</p><h2 id="audit-title" className="mt-1 text-xl font-bold">Audit trail</h2><p className="mt-1 text-sm text-slate-500">{consent.consentId} · {consent.fiuId || "Requesting institution"}</p></div>
                <button type="button" className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50" onClick={onClose} aria-label="Close audit trail"><FiX /></button>
            </header>
            <div className="max-h-[65vh] space-y-3 overflow-y-auto p-6">
                {loading ? <p className="text-sm text-slate-500">Loading audit events…</p> : error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p> : events.length === 0 ? <div className="rounded-lg bg-slate-50 p-5 text-sm text-slate-600"><FiActivity className="mb-2 h-5 w-5 text-slate-500" />No blockchain audit events are available for this consent yet.</div> : events.map((event, index) => <article key={`${event.eventType}-${index}`} className="rounded-lg border border-slate-200 bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2"><strong>{stateText(event.eventType)}</strong><Status value={event.status} /></div>
                    <dl className="mt-3 grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">
                        <div><dt className="text-xs text-slate-500">Recorded · {event.attempts ?? 0} submission attempts</dt><dd className="mt-0.5">{dateTime(event.recordedAt)}</dd></div>
                        <div><dt className="text-xs text-slate-500">On-chain verification</dt><dd className="mt-0.5 font-semibold">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</dd></div>
                        <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Transaction hash</dt><dd className="mt-0.5 break-all font-mono text-xs">{event.transactionHash || "—"}</dd></div>
                        <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Message</dt><dd className="mt-0.5 text-slate-700">{event.message || "—"}</dd></div>
                    </dl>
                </article>)}
            </div>
        </section>
    </div>;
}

export default function AaDashboard() {
    const session = getSession();
    const userId = session?.userId;
    const [loadErrors, setLoadErrors] = useState({});
    const [accounts, setAccounts] = useState([]);
    const [consents, setConsents] = useState([]);
    const [profile, setProfile] = useState(null);
    const [profileForm, setProfileForm] = useState({ name: "", email: "", mobile: "" });
    const [profileEditing, setProfileEditing] = useState(false);
    const [profileSaving, setProfileSaving] = useState(false);
    const selection = useRef(0);
    const [registration, setRegistration] = useState(null);
    const [selectedConsent, setSelectedConsent] = useState(null);
    const [selectedRequest, setSelectedRequest] = useState(null);
    const [selectedDataAccountId, setSelectedDataAccountId] = useState("");
    const [auditEvents, setAuditEvents] = useState([]);
    const [auditLoading, setAuditLoading] = useState(false);
    const [auditError, setAuditError] = useState("");
    const [auditOpen, setAuditOpen] = useState(false);
    const [journeyCase, setJourneyCase] = useState("");
    const [activeView, setActiveView] = useState(() => ["accounts","consents","requests","audit","profile","applications"].includes(window.location.hash.slice(1)) ? window.location.hash.slice(1) : "dashboard");
    const [loading, setLoading] = useState(true);
    const [working, setWorking] = useState(false);
    const location = useLocation();
    const result = location.state?.bankResult;
    const [error, setError] = useState(result?.error || "");
    const [notice, setNotice] = useState(result?.notice || "");
    const returnKey = "bank-return-" + userId;
    const [returnId, setReturnId] = useState(() => result ? sessionStorage.getItem(returnKey) : null);
    const resumeConsent = consents.find(row => row.consentId === returnId);
    const linking = useRef(false);
    useEffect(() => {
        sessionStorage.removeItem(returnKey);
        if (result) window.history.replaceState({ ...window.history.state, usr: null }, "", window.location.href);
    }, [returnKey, result]);

    const consentCounts = useMemo(() => ({
        total: consents.length,
        active: consents.filter((item) => item.status === "ACTIVE").length,
        pending: consents.filter((item) => item.status === "PENDING").length,
        expired: consents.filter((item) => item.status === "EXPIRED").length,
        revoked: consents.filter((item) => item.status === "REVOKED").length,
    }), [consents]);

    const refreshVersion = useRef(0);
    const refresh = useCallback(async () => {
        if (!userId) return;
        const version = ++refreshVersion.current;
        const [linked, consentList, currentProfile] = await Promise.allSettled([
            api("aa", `/aa/accounts/${encodeURIComponent(userId)}`),
            api("aa", `/aa/consents/user/${encodeURIComponent(userId)}`),
            api("aa", "/aa/auth/profile"),
        ]);
        if (version !== refreshVersion.current) return;
        const failures = {};
        if (linked.status === "fulfilled") setAccounts(linked.value);
        else failures.accounts = "Linked accounts could not be loaded.";
        if (consentList.status === "fulfilled") setConsents(consentList.value);
        else failures.consents = "Consent records could not be loaded.";
        if (currentProfile.status === "fulfilled") {
            const { name, email, mobile } = currentProfile.value;
            setProfile(currentProfile.value);
            setProfileForm({ name: name || "", email: email || "", mobile: mobile || "" });
        } else failures.profile = "Profile could not be loaded.";
        setLoadErrors(failures);
        setLoading(false);
    }, [userId]);

    useEffect(() => { const timer = window.setTimeout(refresh, 0); return () => window.clearTimeout(timer); }, [refresh]);

    const openConsent = useCallback(async (consent) => {
        const version = ++selection.current;
        setSelectedConsent(consent);
        setSelectedRequest(null);
        setRegistration(null);
        setSelectedDataAccountId("");
        setAuditEvents([]);
        setAuditError("");
        setAuditLoading(true);
        setError("");
        const current = () => selection.current === version;
        await Promise.all([
            api("aa", "/aa/consents/" + encodeURIComponent(consent.consentId) + "/blockchain-audit")
                .then(events => { if (current()) setAuditEvents(events); })
                .catch(e => { if (current()) setAuditError(e.message); })
                .finally(() => { if (current()) setAuditLoading(false); }),
            consent.requestId && api("aa", "/aa/data-requests/" + encodeURIComponent(consent.requestId))
                .then(row => { if (current() && row.consentId === consent.consentId) {
                    setSelectedRequest(row);
                    if (row.approvedAccountId) setSelectedDataAccountId(String(row.approvedAccountId));
                } })
                .catch(e => { if (current()) setError(e.message); }),
        ]);
    }, []);

    const onActivity = useCallback(async (data) => {
        setRegistration(data.registration || "NONE");
        if (selectedConsent?.status === "REVOKED" && data.revocation === "SUCCEEDED") {
            setNotice(previous => previous.includes("Bank confirmation is pending") ?
                "The bank confirmed revocation. Report access is blocked. Previously received copies cannot be recalled." : previous);
        }
        if (selectedConsent?.status !== "PENDING" || !["SUCCEEDED", "CANCELLED"].includes(data.registration)) return;
        const version = selection.current;
        try {
            const current = await api("aa", "/aa/consents/" + encodeURIComponent(selectedConsent.consentId));
            if (version !== selection.current || current.status === "PENDING") return;
            setActiveView("consents");
            setNotice(current.status === "ACTIVE" ? "Bank confirmed consent. Review the account before sending data." : "Consent is no longer pending.");
            await Promise.all([openConsent(current), refresh()]);
        } catch (e) { if (version === selection.current) setError(e.message); }
    }, [selectedConsent, refresh, openConsent]);

    const openDashboardConsent = (consent) => {
        setActiveView("consents");
        void openConsent(consent);
    };

    const startBankAuthorization = async () => {
        if (linking.current) return;
        linking.current = true;
        setWorking(true);
        setError("");
        setNotice("");
        try {
            const result = await api("aa", "/aa/accounts/authorization/start", { method: "POST" });
            const url = new URL(result.authorizationUrl);
            if (!["https:", "http:"].includes(url.protocol) || !url.searchParams.get("state")) {
                throw new Error("Bank connection unavailable. Try again later.");
            }
            if (returnId) sessionStorage.setItem(returnKey, returnId);
            window.location.assign(url.href);
        } catch (requestError) {
            linking.current = false;
            setWorking(false);
            setError(requestError.message);
        }
    };

    useEffect(() => {
        const restore = event => {
            if (!event.persisted) return;
            linking.current = false;
            setWorking(false);
            refresh();
        };
        window.addEventListener("pageshow", restore);
        return () => window.removeEventListener("pageshow", restore);
    }, [refresh]);

    const releaseApprovedData = async () => {
        if (!selectedConsent?.requestId || !selectedDataAccountId) return;
        const version = selection.current;
        const account = accounts.find(item => String(item.id) === String(selectedDataAccountId));
        if (!account || !window.confirm("Send the approved data from " + account.bankName + " ending " +
            account.accountNumberLastFour + " to " + selectedConsent.fiuId + "? Revocation cannot undo this delivery.")) return;
        setWorking(true); setError(""); setNotice("");
        try {
            const result = await api("aa", `/aa/data-requests/${encodeURIComponent(selectedConsent.requestId)}/execute`, { method: "POST", query: { accountId: selectedDataAccountId } });
            if (version !== selection.current) return;
            setNotice(result.message || "Approved data was delivered to the requesting institution.");
            const latest = await api("aa", "/aa/data-requests/" + encodeURIComponent(selectedConsent.requestId)); if (version === selection.current) setSelectedRequest(latest);
        } catch (requestError) {
            if (version !== selection.current) return;
            setError(requestError.message);
            try { const latest = await api("aa", "/aa/data-requests/" + encodeURIComponent(selectedConsent.requestId)); if (version === selection.current) setSelectedRequest(latest); } catch { /* Keep the original delivery error visible. */ }
        } finally { setWorking(false); }
    };

    const decideConsent = async (action) => {
        if (!selectedConsent) return;
        const chosen = accounts.find(a => String(a.id) === selectedDataAccountId);
        const chooseBank = action === "approve" && !selectedConsent.fipId;
        if (chooseBank && !chosen) return;
        const question = {
            approve: "Allow " + selectedConsent.fiuId + " to request " + String(selectedConsent.dataScopes || selectedRequest?.dataScopes || "the listed records").split(",").map(scope => scope.trim()).join(", ") +
                " for " + selectedConsent.purpose + (chooseBank ? " from " + chosen.bankName + " ending " + chosen.accountNumberLastFour : "") + "? You will confirm delivery separately.",
            reject: "Reject this request from " + selectedConsent.fiuId + "? This decision closes the request.",
            revoke: "Block future sharing with " + selectedConsent.fiuId + " under this consent? This closes report access. Previously received copies cannot be recalled.",
        };
        if (!window.confirm(question[action])) return;
        const version = selection.current;
        setWorking(true); setError(""); setNotice("");
        try {
            const updated = await api("aa", `/aa/consents/${encodeURIComponent(selectedConsent.consentId)}/${action}`, { method: "PUT", query: chooseBank ? { accountId: chosen.id } : undefined });
            if (version !== selection.current) { await refresh(); return; }
            setActiveView("consents");
            setSelectedConsent(updated);
            setNotice({
                approve: "Approval requested. Consent becomes active after bank confirmation.",
                reject: "Consent rejected.",
                revoke: "Future access through ConsentChain is blocked. Bank confirmation is pending. Report access is blocked.",
            }[action]);
            await refresh();
            if (version === selection.current) await openConsent(updated);
        } catch (requestError) {
            if (version === selection.current) setError(requestError.message === "Unable to process this request"
                ? "Could not confirm the consent decision. Refresh its status before retrying." : requestError.message);
        }
        finally { setWorking(false); }
    };

    const saveProfile = async (event) => {
        event.preventDefault();
        setProfileSaving(true); setError(""); setNotice("");
        try {
            const updated = await api("aa", "/aa/auth/profile", { method: "PUT", body: profileForm });
            setProfile(updated);
            setProfileForm({ name: updated.name || "", email: updated.email || "", mobile: updated.mobile || "" });
            setSession({ ...getSession(), name: updated.name });
            setProfileEditing(false);
            setNotice("Your profile was updated.");
        } catch (requestError) { setError(requestError.message); }
        finally { setProfileSaving(false); }
    };

    const loadError = activeView === "applications" ? null : activeView === "accounts" ? loadErrors.accounts : activeView === "profile" ?
        loadErrors.profile : loadErrors.consents || (selectedConsent && loadErrors.accounts);
    useEffect(() => {
        const url = new URL(window.location.href);
        url.hash = activeView === "dashboard" ? "" : activeView;
        window.history.replaceState(window.history.state, "", url);
    }, [activeView]);

    const navItems = [
        { key: "dashboard", label: "Dashboard", iconName: "dashboard" },
        { key: "applications", label: "Loan Application", iconName: "operations" },
        { key: "requests", label: "Consent Requests", iconName: "requests", count: consentCounts.pending },
        { key: "consents", label: "My Consents", iconName: "consents" },
        { key: "accounts", label: "Linked Accounts", iconName: "accounts" },
        { key: "audit", label: "Audit Activity", iconName: "audit" },
        { key: "profile", label: "Profile", iconName: "profile" },
    ];
    const sortedConsents = useMemo(() => [...consents].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)), [consents]);
    const visibleConsents = activeView === "requests" ? sortedConsents.filter((item) => item.status === "PENDING") : sortedConsents;
    const selectedConsentForView = ["consents", "requests"].includes(activeView)
        ? visibleConsents.find((item) => item.consentId === selectedConsent?.consentId) || null
        : null;
    const title = { applications: "Loan Application", dashboard: `Welcome, ${profile?.name || session?.name || session?.username || "there"}`, consents: "My Consents", requests: "Consent Requests", audit: "Audit Activity", accounts: "Linked Bank Accounts", profile: "Profile" }[activeView];

    const showLoanConsent = async requestId => {
        try {
            const row = await api("aa", "/aa/data-requests/" + encodeURIComponent(requestId));
            const current = await api("aa", "/aa/consents/" + encodeURIComponent(row.consentId));
            await refresh();
            setActiveView("consents");
            await openConsent(current);
        } catch (e) { setError(e.message); }
    };

    return <PortalShell role="USER" pageTitle={navItems.find(item => item.key === activeView)?.label} active={activeView} navItems={navItems} onNavSelect={(item) => {
        setReturnId(null);
        setJourneyCase("");
        setActiveView(item.key);
        setError("");
        setNotice("");
        if (["dashboard", "requests", "consents", "audit", "applications"].includes(item.key)) {
            selection.current++;
            setSelectedConsent(null);
            setSelectedRequest(null);
            setSelectedDataAccountId("");
            setAuditEvents([]);
        }
    }} showSecureBadge={false} showRefreshButton={false}>
        <main className="aa-dashboard-main" data-view={activeView}>
            {activeView === "dashboard" ? <header className="customer-welcome">
                <div>
                    <h1>{title}</h1>
                    <p>{loading || loadError ? "Manage access to your financial records." : consentCounts.pending
                        ? `${consentCounts.pending} ${consentCounts.pending === 1 ? "request needs" : "requests need"} your decision.`
                        : "No consent requests are waiting for your decision."}</p>
                </div>
                <button type="button" onClick={() => setActiveView(consentCounts.pending ? "requests" : "accounts")}>
                    {consentCounts.pending ? "Review requests" : "Manage accounts"} <FiArrowRight />
                </button>
            </header> : <div className="aa-page-heading">
                <PortalTitle section={activeView}>{title}</PortalTitle></div>}
            {loadError && <div role="alert" className="aa-alert">{loadError} <button type="button" onClick={refresh}>Retry</button></div>}
            {error && <div role="alert" className="aa-alert"><FiAlertCircle />{error}</div>}
            {notice && <div role="status" className="aa-notice"><FiCheckCircle />{notice}</div>}

            {activeView === "applications" && <LoanDesk onConsents={showLoanConsent} startNew={journeyCase === null} initialReference={journeyCase || ""} />}
            {activeView === "dashboard" && <>
                <section className="aa-summary-grid aa-dashboard-summary" aria-label="Consent summary">
                    <SummaryCard icon={FiLayers} label="Total Consents" value={consentCounts.total} loading={loading} />
                    <SummaryCard icon={FiCheckCircle} label="Active" value={consentCounts.active} tone="green" loading={loading} />
                    <SummaryCard icon={FiClock} label="Pending" value={consentCounts.pending} tone="amber" loading={loading} />
                    <SummaryCard icon={FiXCircle} label="Expired" value={consentCounts.expired} tone="red" loading={loading} />
                </section>
                <LoanJourney onOpen={reference => {
                    setJourneyCase(reference || null);
                    setActiveView("applications");
                }} onRequest={showLoanConsent} />
                <div className="customer-overview">
                    <section className="customer-recent">
                        <header className="aa-panel-heading">
                            <h2>Recent consents</h2>
                            <button className="aa-text-button" onClick={() => setActiveView("consents")}>View all <FiArrowRight /></button>
                        </header>
                        {!sortedConsents.length && <p className="aa-empty-message">{loading ? "Loading consents…" : loadError ? "Consent records unavailable." : "Your first consent will appear here after a lender requests your records."}</p>}
                        {sortedConsents.slice(0, 6).map(row => <button type="button" key={row.consentId}
                            className="customer-consent" onClick={() => openDashboardConsent(row)}>
                            <span className="customer-initial">{row.fiuId?.slice(0,2) || <FiFileText />}</span>
                            <span><strong>{row.purpose || "Data request"}</strong>
                                <small>{row.fiuId || "—"} · Data through {date(row.toDate || row.expiresAt)}</small>
                                <small title={row.consentId}>{row.consentId}</small>
                            </span>
                            <Status value={row.status} /><FiArrowRight aria-hidden="true" />
                        </button>)}
                    </section>
                    <aside className="customer-tools" aria-label="Linked accounts and consent status">
                        <section className="customer-account-summary">
                            <h2>Linked accounts <span className="aa-record-count">{loading || loadErrors.accounts ? "—" : accounts.length}</span></h2>
                            {loadErrors.accounts ? <p>Accounts unavailable.</p> : loading ? <p>Loading accounts…</p> :
                                accounts.length === 0 ? <p>No accounts linked yet.</p> : accounts.slice(0, 3).map(account =>
                                    <button key={account.id} className="account-shortcut" onClick={() => setActiveView("accounts")}>
                                        {hasBankBrand(account.bankName) ? <BankLogo name={account.bankName} /> : account.bankName}
                                        <strong>•••• {account.accountNumberLastFour || "••••"}</strong>
                                        <FiArrowRight aria-hidden="true" />
                                    </button>
                                )}
                        </section>
                    <StatusOverview title="Consent status" rows={consents} ring />
                    </aside>
                </div>
            </>}

            {(activeView === "consents" || activeView === "requests") && <section className={`${panel} aa-full-list`}>
                <header className="aa-panel-heading"><h2>{activeView === "requests" ? "Awaiting your decision" : "All consents"}</h2><span className="aa-record-count">{visibleConsents.length} {visibleConsents.length === 1 ? "consent" : activeView === "requests" ? "requests" : "consents"}</span></header>
                <div className={`aa-work-area aa-expanded-work-area ${selectedConsentForView ? "has-details" : "list-only"}`}><div className="aa-list-panel-inner"><ConsentTable rows={visibleConsents} selectedId={selectedConsentForView?.consentId} onSelect={openConsent} emptyMessage={loading ? "Loading consent records…" : activeView === "requests" ? "There are no consent requests waiting for you." : "No consent records yet."} /></div>{selectedConsentForView && <ConsentDetails key={selectedConsentForView.consentId} registration={registration} onActivity={onActivity} consent={selectedConsentForView} request={selectedRequest} onRefreshReview={() => openConsent(selectedConsentForView)} accounts={loadErrors.accounts ? [] : accounts} onLink={() => { setReturnId(selectedConsentForView.consentId); setActiveView("accounts"); }} working={working} onApprove={() => decideConsent("approve")} onReject={() => decideConsent("reject")} onRevoke={() => decideConsent("revoke")} onAccountChange={setSelectedDataAccountId} selectedAccountId={selectedDataAccountId} onRelease={releaseApprovedData} onAudit={() => setAuditOpen(true)} auditCount={auditEvents.length} />}</div>
            </section>}

            {activeView === "accounts" && <section className="linked-workspace">
                <article className="bank-connect">
                    <FiLink2 aria-hidden="true" />
                    <h2>Link a bank account</h2>
                    <p>Use your bank login for the same PAN as your customer profile.</p>
                    <ol><li>Sign in on the bank page.</li><li>Choose the account to link.</li><li>Return here to verify the last four digits.</li></ol>
                    <button className="cc-btn" onClick={startBankAuthorization} disabled={working || loading}>
                        {working ? "Opening bank…" : accounts.length ? "Link another account" : "Connect to your bank"} <FiArrowRight />
                    </button>
                    <small><FiShield /> Linking alone does not share your records.</small>
                </article>
                <section className="linked-records">
                    <header><h2>Your accounts</h2><span>{loading || loadErrors.accounts ? "—" : accounts.length}</span>
                        <button type="button" disabled={loading || working} onClick={() => { setLoading(true); refresh(); }}>{loading ? "Refreshing…" : "Refresh"}</button>
                    </header>
                    {loading ? <div role="status" className="cc-skeleton" aria-label="Loading accounts" /> :
                        loadErrors.accounts ? <p>Account list unavailable. Retry when the bank connection is ready.</p> :
                        !accounts.length ? <div className="linked-empty"><FiLink2 /><h3>No linked accounts yet</h3>
                            <p>Connect an account to use it in a lender’s request.</p></div> :
                        accounts.map(account => <article className="linked-record" key={account.id}>
                            {hasBankBrand(account.bankName) ? <BankLogo name={account.bankName} /> : <strong>{account.bankName}</strong>}
                            <div><strong>•••• {account.accountNumberLastFour}</strong>
                                <small>IFSC {account.ifsc || "unavailable"} · Linked {date(account.linkedAt)}</small></div>
                            {account.eligibleForSharing && account.status === "LINKED" ? <Status value="LINKED" /> :
                                <span className="link-unavailable">Unavailable for sharing</span>}
                        </article>)}
                    {resumeConsent && <button className="cc-btn primary" disabled={working} onClick={() => {
                        setReturnId(null); setNotice(""); openDashboardConsent(resumeConsent);
                    }}>Return to {resumeConsent.fiuId} consent <FiArrowRight /></button>}
                </section>
            </section>}

            {activeView === "audit" && <section className={`${panel} aa-audit-page`}><header className="aa-panel-heading"><div><h2>Choose a consent</h2></div></header><div className="aa-work-area aa-expanded-work-area"><div className="aa-list-panel-inner"><ConsentTable rows={sortedConsents} selectedId={selectedConsent?.consentId} onSelect={openConsent} emptyMessage={loading ? "Loading consent records…" : "No consent records are available."} /></div>{selectedConsent && <section className={`${panel} aa-audit-preview`}><div className="aa-panel-heading"><div><h2>{selectedConsent ? `Audit Trail · ${selectedConsent.consentId}` : "Audit trail"}</h2><p>{selectedConsent ? "On-chain submission and verification events." : "Select a consent to load its audit trail."}</p></div><FiShield /></div>{selectedConsent && <ConsentTimeline key={selectedConsent.consentId} consentId={selectedConsent.consentId} />}{selectedConsent && (auditLoading ? <p className="aa-empty-message">Loading audit events…</p> : auditError ? <p className="aa-alert">{auditError}</p> : auditEvents.length ? <AuditEvents events={auditEvents} /> : <p className="aa-empty-message">No blockchain audit events are available yet.</p>)}</section>}</div></section>}

            {activeView === "profile" && <section className={`${panel} aa-profile-card`}><div className="aa-profile-avatar"><UserMark size={58} /></div><div className="aa-profile-body"><header className="aa-profile-header"><div><p className="aa-overline">ACCOUNT INFORMATION</p><h2>{profile?.name || session?.username || "AA User"}</h2></div>{!profileEditing && <button type="button" className="aa-secondary-button" onClick={() => setProfileEditing(true)} disabled={!profile}><FiFileText /> Edit Profile</button>}</header>
                {profileEditing ? <form className="aa-profile-form" onSubmit={saveProfile}>
                    <label>Full name<input autoComplete="name" required maxLength={120} value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} /></label>
                    <label>Email address<input type="email" autoComplete="email" required value={profileForm.email} onChange={(event) => setProfileForm({ ...profileForm, email: event.target.value })} /></label>
                    <label>Mobile number<input type="tel" autoComplete="tel" required minLength={8} maxLength={20} value={profileForm.mobile} onChange={(event) => setProfileForm({ ...profileForm, mobile: event.target.value })} /></label>
                    <div className="aa-action-row"><button className={primaryButton} type="submit" disabled={profileSaving}>{profileSaving ? "Saving…" : "Save changes"}</button><button className="aa-secondary-button" type="button" disabled={profileSaving} onClick={() => { setProfileForm({ name: profile?.name || "", email: profile?.email || "", mobile: profile?.mobile || "" }); setProfileEditing(false); }}>Cancel</button></div>
                </form> : <><dl className="aa-profile-fields"><div><dt>Full name</dt><dd>{profile?.name || "—"}</dd></div><div><dt>Email</dt><dd>{profile?.email || "—"}</dd></div><div><dt>Mobile</dt><dd>{profile?.mobile || "—"}</dd></div><div><dt>Username</dt><dd>{profile?.username || "—"}</dd></div><div><dt>Role</dt><dd>{profile?.role || session?.role || "USER"}</dd></div><div><dt>Account created</dt><dd>{date(profile?.createdAt)}</dd></div></dl><p className="aa-profile-note">You can update your name, email and mobile number. Username, PAN and login credentials are not editable here.</p></>}
            </div></section>}
        </main>
        {auditOpen && selectedConsent && <AuditTrailDialog consent={selectedConsent} events={auditEvents} loading={auditLoading} error={auditError} onClose={() => setAuditOpen(false)} />}
    </PortalShell>;
}

function SummaryCard({ icon: Icon, label, value, tone = "neutral", loading }) {
    return <article className="aa-summary-card"><span className={`aa-summary-icon ${tone}`}><Icon /></span><div><p>{label}</p><strong>{loading ? "—" : value}</strong></div></article>;
}

function ConsentDetails({ onRefreshReview, onLink, registration, onActivity, consent, request, accounts, working, onApprove, onReject, onRevoke, onAccountChange, selectedAccountId, onRelease, onAudit, auditCount }) {
    const waitingForBank = consent?.status === "PENDING" && registration && registration !== "NONE";
    const workflow = waitingForBank ? (registration === "FAILED" ? "REGISTRATION_FAILED" : "REGISTERING") : request?.status;
    const requestFip = resolveBankBrand(consent.fipId || request?.fipId)?.id || String(consent.fipId || request?.fipId || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const compatibleAccounts = accounts.filter((account) => {
        if (account.status !== "LINKED" || !account.eligibleForSharing) return false;
        if (request?.approvedAccountId && String(request.approvedAccountId) !== String(account.id)) return false;
        const bank = resolveBankBrand(account.bankName)?.id || String(account.bankName || "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace("BANK", "");
        return !requestFip || bank === requestFip;
    });
    return <aside className={`${panel} aa-details-panel`}>
        <header className="aa-panel-heading"><h2>{consent?.fiuId || "Consent details"}</h2>{consent && <Status value={consent.status} />}</header>
        {!consent ? <div className="aa-empty-message"><FiFileText /><span>Select a consent from the list to view its details.</span></div> : <div className="aa-detail-content">
            <div className="permission-summary">
                <strong>{consent.purpose}</strong>
                <div>{String(consent.dataScopes || request?.dataScopes || "").split(",").filter(Boolean).map(scope =>
                    <span key={scope}>{scope.trim().toLowerCase().replaceAll("_"," ")}</span>)}</div>
                <p>{date(consent.fromDate)} – {date(consent.toDate)}</p>
            </div>
            <DetailRow label="Provider bank" value={requestFip || (consent.status === "PENDING" ? "Your choice" : "—")} />
            <DetailRow label="Consent expires" value={dateTime(consent.expiresAt)} />
            <details className="permission-ids"><summary>Reference IDs</summary>
                <div>Consent <RecordId value={consent.consentId} /></div>
                {consent.requestId && <div>Request <RecordId value={consent.requestId} /></div>}
            </details>
            {request?.status && <div className="aa-workflow-state"><span>Request workflow</span><Status value={workflow} />{request.fulfillmentAttempts > 0 && <small>Delivery attempts: {request.fulfillmentAttempts}</small>}</div>}
            {request?.lastError && <div role="alert" className="aa-workflow-error"><strong>Delivery needs attention</strong><p>{request.lastError}</p></div>}
            {consent.status === "PENDING" && <div className="aa-release-box">
                {requestFip ? <>
                    <h3>{requestFip} account</h3>
                    {!waitingForBank && <p>This request is limited to {requestFip}. You will confirm delivery separately after bank verification.</p>}
                    {compatibleAccounts.map(a => <strong key={a.id}>{a.bankName} ending {a.accountNumberLastFour}</strong>)}
                </> : <>
                    <h3>Choose an account</h3>
                    <p>Approve access to one account for {consent.fiuId}. You’ll confirm delivery separately after the bank responds.</p>
                    {compatibleAccounts.map(a => <label key={a.id} className="aa-bank-choice">
                        <input type="radio" name="consent-account" value={a.id} disabled={working}
                            checked={String(a.id) === selectedAccountId} onChange={event => onAccountChange(event.target.value)} />
                        <span>{a.bankName} · ending {a.accountNumberLastFour}</span>
                    </label>)}
                </>}
                {!compatibleAccounts.length && <p>No eligible linked account. Link an account before approving.</p>}
                {registration === "NONE" && (!requestFip || !compatibleAccounts.length) ? <button type="button" disabled={working} className="aa-text-button" onClick={onLink}>Link a bank account</button> : null}
                {waitingForBank && <p role="status">{registration === "FAILED"
                    ? "Your approval was recorded. An administrator can retry registration. No records have been sent to the lender."
                    : "Your approval was recorded. You will confirm delivery separately after bank verification."}</p>}
            </div>}
            {consent.status === "PENDING" && registration === "NONE" && <div className="aa-action-row"><button className="cc-btn positive" onClick={onApprove} disabled={working || !compatibleAccounts.length || (!requestFip && !compatibleAccounts.some(a => String(a.id) === selectedAccountId))}>Approve consent</button><button className="aa-danger-button" onClick={onReject} disabled={working}>Reject</button></div>}
            {consent.status === "ACTIVE" && <button className="aa-danger-button aa-revoke-button" onClick={onRevoke} disabled={working}>Revoke consent</button>}
            {consent.status === "ACTIVE" && request?.approvedAccountId && request?.bankReview !== "VERIFIED" &&
                <p className="loan-help">{request.bankReview === "HOLD" ? "The bank placed delivery on hold." : "Waiting for the bank to verify the selected account."} You can still revoke consent. <button className="cc-btn" disabled={working} onClick={onRefreshReview}>Check bank status</button></p>}
            {consent.status === "ACTIVE" && (!request?.approvedAccountId || request.bankReview === "VERIFIED") && ["CONSENT_APPROVED", "DATA_REQUESTED", "FULFILLMENT_FAILED"].includes(request?.status) && <div className="aa-release-box"><h3>{request?.approvedAccountId ? "Confirm delivery" : request?.status === "CONSENT_APPROVED" ? "Choose the account to continue" : request?.status === "FULFILLMENT_FAILED" ? "Retry data delivery" : "Data delivery"}</h3><p>{request?.approvedAccountId ? "Only the account you approved can be used for this request." : request?.status === "CONSENT_APPROVED" ? `Consent is active. Select a linked ${request?.fipId || "bank"} account to start the authorized fetch.` : "Choose the linked account for this approved request. A failed delivery can be retried."}</p><label>Account<select disabled={!!request?.approvedAccountId} value={selectedAccountId} onChange={(event) => onAccountChange(event.target.value)}><option value="">Select linked account</option>{compatibleAccounts.map((account) => <option key={account.id} value={account.id}>{account.bankName} · ending {account.accountNumberLastFour}</option>)}</select></label>{compatibleAccounts.length === 0 && <small>No linked account is available for {request?.fipId || "this provider"}. <button type="button" disabled={working} className="aa-text-button" onClick={onLink}>Check linked accounts</button></small>}<button className="cc-btn positive" onClick={onRelease} disabled={working || !compatibleAccounts.some(account => String(account.id) === selectedAccountId)}>{working ? "Sending data…" : request?.status === "FULFILLMENT_FAILED" ? "Retry delivery" : "Send approved data"}</button></div>}
            <ConsentTimeline consentId={consent.consentId} revision={request?.status + ":" + request?.fulfillmentAttempts + ":" + auditCount} onChange={onActivity} />
            <button className="aa-audit-button" onClick={onAudit}><FiActivity /> Blockchain audit <span>{auditCount}</span></button>
        </div>}
    </aside>;
}

function DetailRow({ label, value }) { return <div className="aa-detail-row"><span>{label}</span><strong>{value || "—"}</strong></div>; }

function AuditEvents({ events }) {
    return <div className="aa-audit-event-list">{events.map((event, index) => <article className="aa-audit-event" key={`${event.eventType}-${index}`}><div className="flex items-center justify-between gap-3"><strong>{stateText(event.eventType)}</strong><Status value={event.status} /></div><p>{dateTime(event.recordedAt)}</p><p className="aa-verified-state">{event.verifiedOnChain === true ? "Verified on chain" : "Not verified"}</p><code>{event.transactionHash || "No transaction hash"}</code><small>{event.message || "—"}</small></article>)}</div>;
}
