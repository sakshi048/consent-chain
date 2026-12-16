import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiCalendar, FiCheck, FiDatabase, FiFileText, FiUser } from "react-icons/fi";
import { api } from "../api";
import PortalShell from "../components/layout/PortalShell";
import "./FiuCreateRequest.css";

const scopes = ["ACCOUNT", "TRANSACTIONS", "LOANS"];
const asLocalDateInput = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
const today = asLocalDateInput(new Date());
const sixMonthsAgo = new Date();
sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
const defaultFromDate = asLocalDateInput(sixMonthsAgo);

export default function FiuCreateRequest() {
    const navigate = useNavigate();
    const submission = useRef(null);
    const [fips, setFips] = useState([]);
    const [form, setForm] = useState({ customerPan: "", purpose: "", dataScopes: ["ACCOUNT"], fromDate: defaultFromDate, toDate: today, fipId: "" });
    const [loadingFips, setLoadingFips] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        let alive = true;
        api("aa", "/aa/data-requests/available-fips")
            .then((items) => { if (alive) { const available = Array.isArray(items) ? items : []; setFips(available); setForm((current) => ({ ...current, fipId: current.fipId || available[0] || "" })); } })
            .catch((e) => { if (alive) setError(e.message); })
            .finally(() => { if (alive) setLoadingFips(false); });
        return () => { alive = false; };
    }, []);

    const updateScope = (scope) => setForm((current) => ({ ...current, dataScopes: current.dataScopes.includes(scope) ? current.dataScopes.filter((item) => item !== scope) : [...current.dataScopes, scope] }));
    const submit = async (event) => {
        event.preventDefault(); setSaving(true); setError("");
        try {
            const terms = { ...form, customerPan: form.customerPan.trim().toUpperCase(), purpose: form.purpose.trim() };
            const signature = JSON.stringify(terms);
            // Reuse the same id when the server may have accepted an earlier timed-out submission.
            if (submission.current?.signature !== signature) {
                submission.current = { signature, requestId: "REQ-" + crypto.randomUUID().toUpperCase() };
            }
            const { requestId } = submission.current;
            const created = await api("aa", "/aa/data-requests", { method: "POST", body: { requestId, ...terms } });
            navigate(`/fiu/requests/${encodeURIComponent(created.requestId || requestId)}`);
        } catch (e) { setError(e.message); }
        finally { setSaving(false); }
    };

    return <PortalShell role="FIU" active="requests" pageTitle="Create request" showRefreshButton={false} compactNav navItems={[
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fiu/dashboard" },
        { key: "requests", label: "My requests", iconName: "requests", href: "/fiu/requests" },
    ]}>
        <main className="role-dashboard fiu-create-page mx-auto max-w-4xl px-5 py-8">
            <button type="button" className="fiu-create-back" onClick={() => navigate("/fiu/dashboard")}><FiArrowLeft /> Back to dashboard</button>
            <header className="fiu-create-heading"><p className="fiu-create-eyebrow">NEW DATA REQUEST</p><h1>Create a request</h1><p>Specify whose financial data you need, from which institution, and for what period.</p></header>
            {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
            <form className="fiu-create-card" onSubmit={submit}>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiUser /></span><div><h2>Customer and institution</h2><p>Match the request to the customer’s AA profile and their data provider.</p></div></div>
                    <div className="fiu-create-fields two-col">
                        <label>Customer PAN<input required maxLength={10} minLength={10} pattern="[A-Za-z]{5}[0-9]{4}[A-Za-z]" value={form.customerPan} onChange={(e) => setForm({ ...form, customerPan: e.target.value.toUpperCase() })} placeholder="Enter PAN linked to the AA profile" autoComplete="off" /></label>
                        <label>Financial information provider<select required disabled={loadingFips || fips.length === 0} value={form.fipId} onChange={(e) => setForm({ ...form, fipId: e.target.value })}><option value="">{loadingFips ? "Loading institutions…" : "Select a provider"}</option>{fips.map((fip) => <option key={fip} value={fip}>{fip}</option>)}</select></label>
                    </div>
                </section>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiFileText /></span><div><h2>Purpose and data</h2><p>Request only the information needed for this use.</p></div></div>
                    <div className="fiu-create-fields">
                        <label>Purpose<input required maxLength={160} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="For example, personal loan assessment" /></label>
                        <fieldset><legend>Data scopes</legend><div className="fiu-scope-options">{scopes.map((scope) => <label className={`fiu-scope-option ${form.dataScopes.includes(scope) ? "is-selected" : ""}`} key={scope}><input type="checkbox" checked={form.dataScopes.includes(scope)} onChange={() => updateScope(scope)} /><span><FiDatabase /></span><strong>{scope[0] + scope.slice(1).toLowerCase()}</strong></label>)}</div></fieldset>
                    </div>
                </section>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiCalendar /></span><div><h2>Requested date range</h2><p>Choose the period covered by the customer’s consent.</p></div></div>
                    <div className="fiu-create-fields two-col"><label>From date<input type="date" required max={form.toDate || today} value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} /></label><label>To date<input type="date" required min={form.fromDate || undefined} max={today} value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} /><small className="fiu-date-hint">Future dates aren’t available. The demo includes about six months of sample transactions.</small></label></div>
                </section>
                <footer className="fiu-create-footer"><p>The AA user will review and decide on this request. Data becomes available after approval and successful account fulfillment.</p><div><button type="button" className="fiu-cancel-button" onClick={() => navigate("/fiu/dashboard")}>Cancel</button><button type="submit" className="fiu-submit-button" disabled={saving || loadingFips || fips.length === 0 || form.dataScopes.length === 0}><FiCheck />{saving ? "Submitting…" : "Submit request"}</button></div></footer>
            </form>
        </main>
    </PortalShell>;
}
