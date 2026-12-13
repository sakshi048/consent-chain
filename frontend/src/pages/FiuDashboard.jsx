import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiPlus, FiRefreshCw } from "react-icons/fi";
import { api } from "../api";
import { clearSession, getSession } from "../session";
import PortalShell from "../components/layout/PortalShell";

const scopes = ["ACCOUNT", "TRANSACTIONS", "LOANS"];
const emptyForm = { customerPan: "", purpose: "", dataScopes: ["ACCOUNT"], fromDate: "", toDate: "", fipId: "" };
const panel = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const button = "rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50";

function Status({ value }) {
    const text = String(value || "UNKNOWN").replaceAll("_", " ");
    const cls = value === "DATA_RECEIVED" || value === "ACTIVE" || value === "CONSENT_APPROVED"
        ? "bg-emerald-100 text-emerald-800"
        : value === "REJECTED" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800";
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{text}</span>;
}

export default function FiuDashboard() {
    const navigate = useNavigate();
    const session = getSession();
    const [requests, setRequests] = useState([]);
    const [fips, setFips] = useState([]);
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [result, setResult] = useState(null);
    const [resultUnavailable, setResultUnavailable] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [activeSection, setActiveSection] = useState("dashboard");

    const goToSection = (section, target) => {
        setActiveSection(section);
        document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    const loadRequests = useCallback(async () => {
        setError("");
        try {
            const [data, availableFips] = await Promise.all([
                api("aa", "/aa/data-requests"),
                api("aa", "/aa/data-requests/available-fips"),
            ]);
            setRequests(Array.isArray(data) ? data : []);
            setFips(Array.isArray(availableFips) ? availableFips : []);
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(loadRequests, 0);
        return () => window.clearTimeout(timer);
    }, [loadRequests]);

    const counts = useMemo(() => ({
        total: requests.length,
        waiting: requests.filter((r) => r.status === "PENDING_CONSENT").length,
        approved: requests.filter((r) => ["CONSENT_APPROVED", "DATA_REQUESTED"].includes(r.status)).length,
        rejected: requests.filter((r) => r.status === "REJECTED").length,
    }), [requests]);

    const openRequest = async (request) => {
        setSelected(request);
        setConsent(null);
        setAuditEvents([]);
        setResult(null);
        setResultUnavailable(false);
        setError("");
        try {
            const current = await api("aa", `/aa/data-requests/${encodeURIComponent(request.requestId)}`);
            setSelected(current);
            if (current.consentId) {
                try { setConsent(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}`)); }
                catch { /* Request status remains visible if the linked consent cannot be loaded. */ }
                try { setAuditEvents(await api("aa", `/aa/consents/${encodeURIComponent(current.consentId)}/blockchain-audit`)); }
                catch { setAuditEvents([]); }
            }
            if (current.status === "DATA_RECEIVED") {
                try {
                    const data = await api("aa", `/aa/data-requests/${encodeURIComponent(current.requestId)}/result`);
                    let payload = data?.responseData;
                    if (typeof payload === "string") {
                        try { payload = JSON.parse(payload); } catch { /* display the stored text */ }
                    }
                    setResult(payload);
                } catch {
                    setResultUnavailable(true);
                }
            }
        } catch (e) { setError(e.message); }
    };

    const submit = async (event) => {
        event.preventDefault();
        setSaving(true);
        setError("");
        try {
            const requestId = `REQ-${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
            const created = await api("aa", "/aa/data-requests", {
                method: "POST",
                body: {
                    requestId,
                    customerPan: form.customerPan.trim().toUpperCase(),
                    purpose: form.purpose.trim(),
                    dataScopes: form.dataScopes,
                    fromDate: form.fromDate,
                    toDate: form.toDate,
                    fipId: form.fipId || fips[0],
                },
            });
            setForm(emptyForm);
            setShowForm(false);
            await loadRequests();
            await openRequest(created);
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    const logout = () => { clearSession(); navigate("/login", { replace: true }); };
    const updateScope = (scope) => setForm((prev) => ({
        ...prev,
        dataScopes: prev.dataScopes.includes(scope)
            ? prev.dataScopes.filter((item) => item !== scope)
            : [...prev.dataScopes, scope],
    }));

    return (
        <PortalShell role="FIU" active={activeSection} showRefreshButton={false} navItems={[
            { key: "dashboard", label: "Dashboard", iconName: "dashboard", onClick: () => goToSection("dashboard", "top") },
            { key: "requests", label: "My requests", iconName: "requests", onClick: () => goToSection("requests", "requests") },
        ]}>
            <main id="top" className="role-dashboard fiu-dashboard mx-auto grid max-w-7xl gap-6 px-5 py-8 lg:grid-cols-[minmax(0,1fr)_420px]">
                <section>
                    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
                        <div><h1 className="text-3xl font-bold tracking-tight">FIU dashboard</h1><p className="mt-1 text-slate-600">Create data requests and follow consent and delivery status.</p></div>
                        <div className="flex gap-2"><button onClick={loadRequests} className="rounded-lg border border-slate-300 p-3" aria-label="Refresh requests"><FiRefreshCw /></button><button className={button} onClick={() => { setShowForm((v) => !v); setError(""); }}><span className="inline-flex items-center gap-2"><FiPlus /> New request</span></button></div>
                    </div>
                    <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        {[["All requests", counts.total], ["Approved", counts.approved], ["Pending", counts.waiting], ["Rejected", counts.rejected]].map(([label, value]) => <div className={`${panel} p-4`} key={label}><div className="text-sm text-slate-500">{label}</div><div className="mt-1 text-2xl font-bold">{loading ? "—" : value}</div></div>)}
                    </div>
                    {error && <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
                    <section id="requests" className={`${panel} overflow-hidden`}>
                        <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Requests</h2></div>
                        {loading ? <p className="p-6 text-sm text-slate-500">Loading requests…</p> : requests.length === 0 ? <p className="p-6 text-sm text-slate-500">No requests yet. Create a request to start the consent flow.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Request</th><th className="px-5 py-3">Purpose</th><th className="px-5 py-3">FIP</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{requests.map((r) => <tr key={r.requestId} className="cursor-pointer hover:bg-teal-50/50" onClick={() => openRequest(r)}><td className="px-5 py-4 font-semibold text-teal-800">{r.requestId}</td><td className="px-5 py-4">{r.purpose}</td><td className="px-5 py-4 text-slate-600">{r.fipId || "—"}</td><td className="px-5 py-4 text-slate-500">{r.createdAt ? new Date(r.createdAt).toLocaleString() : "—"}</td><td className="px-5 py-4"><Status value={r.status} /></td></tr>)}</tbody></table></div>}
                    </section>
                </section>

                <aside className="space-y-5">
                    {showForm && <section className={`${panel} p-5`}><h2 className="mb-4 text-lg font-semibold">Create data request</h2><form onSubmit={submit} className="space-y-4">
                        <label className="block text-sm font-medium">Customer PAN<input required maxLength={10} value={form.customerPan} onChange={(e) => setForm({ ...form, customerPan: e.target.value.toUpperCase() })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal uppercase" placeholder="PAN linked to the AA profile" /></label>
                        <label className="block text-sm font-medium">Financial information provider<select required value={form.fipId || fips[0] || ""} onChange={(e) => setForm({ ...form, fipId: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal">{fips.map((fip) => <option key={fip} value={fip}>{fip}</option>)}</select></label>
                        <label className="block text-sm font-medium">Purpose<input required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal" placeholder="e.g. Loan application" /></label>
                        <fieldset><legend className="text-sm font-medium">Data requested</legend><div className="mt-2 flex flex-wrap gap-3">{scopes.map((scope) => <label className="flex items-center gap-2 text-sm" key={scope}><input type="checkbox" checked={form.dataScopes.includes(scope)} onChange={() => updateScope(scope)} />{scope.toLowerCase()}</label>)}</div></fieldset>
                        <div className="grid grid-cols-2 gap-3"><label className="text-sm font-medium">From<input type="date" required value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-normal" /></label><label className="text-sm font-medium">To<input type="date" required value={form.toDate} min={form.fromDate || undefined} onChange={(e) => setForm({ ...form, toDate: e.target.value })} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 font-normal" /></label></div>
                        <button className={`${button} w-full`} disabled={saving || form.dataScopes.length === 0}>{saving ? "Submitting…" : "Submit request"}</button>
                    </form></section>}
                    <section className={`${panel} p-5`}><h2 className="mb-3 text-lg font-semibold">Request details</h2>{!selected ? <p className="text-sm text-slate-500">Select a request to see its consent and delivery details.</p> : <div className="space-y-3 text-sm"><div className="flex justify-between gap-4"><span className="text-slate-500">Request ID</span><strong>{selected.requestId}</strong></div><div className="flex justify-between gap-4"><span className="text-slate-500">Request status</span><Status value={selected.status} /></div><div className="flex justify-between gap-4"><span className="text-slate-500">Consent</span><strong>{selected.consentId || "—"}</strong></div>{consent && <div className="flex justify-between gap-4"><span className="text-slate-500">Consent status</span><Status value={consent.status} /></div>}<div><span className="text-slate-500">Requested scopes</span><p className="mt-1">{selected.dataScopes || "—"}</p></div>{selected.consentId && <div className="border-t border-slate-200 pt-3"><h3 className="mb-2 font-semibold">Blockchain audit</h3>{auditEvents.length ? <div className="space-y-3">{auditEvents.map((event, index) => <div key={`${event.eventType}-${index}`} className="rounded-lg bg-slate-50 p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{event.eventType}</strong><Status value={event.status} /></div><p className="mt-1 text-xs text-slate-500">{event.recordedAt ? new Date(event.recordedAt).toLocaleString() : "—"}</p><p className="mt-1 break-all text-xs">Transaction: {event.transactionHash || "—"}</p><p className="mt-1 text-xs font-semibold">{event.verifiedOnChain === true ? "Verified" : "Not verified"}</p><p className="mt-1 text-xs text-slate-600">{event.message}</p></div>)}</div> : <p className="text-slate-500">No blockchain audit events are available yet.</p>}</div>}{selected.status === "DATA_RECEIVED" && <div className="border-t border-slate-200 pt-3"><h3 className="mb-2 font-semibold">Received data</h3>{resultUnavailable ? <p className="text-amber-700">The result is not available from the bank service yet.</p> : result ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-xs">{typeof result === "string" ? result : JSON.stringify(result, null, 2)}</pre> : <p className="text-slate-500">Loading result…</p>}</div>}</div>}</section>
                    <p className="text-xs leading-5 text-slate-500">Requests and consent status are loaded from the AA service. Delivered results are read through the AA service from the bank service.</p>
                </aside>
            </main>
        </PortalShell>
    );
}
