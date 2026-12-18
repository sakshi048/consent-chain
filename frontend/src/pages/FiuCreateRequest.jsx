import { useEffect, useState } from "react";
import LoanDesk from "../components/LoanDesk";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiArrowLeft, FiCalendar, FiCheck, FiFileText, FiUser } from "react-icons/fi";
import { api } from "../api";
import PortalShell from "../components/layout/PortalShell";
import "./FiuCreateRequest.css";

const scopes = ["ACCOUNT", "TRANSACTIONS", "LOANS"];
const asLocalDateInput = (value) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
function initialTerms() {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 6, 1);
    const last = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    start.setDate(Math.min(now.getDate(), last.getDate()));
    return { purpose: "", dataScopes: ["ACCOUNT"], fromDate: asLocalDateInput(start), toDate: asLocalDateInput(now) };
}

export default function FiuCreateRequest() {
    const [params] = useSearchParams();
    const reference = params.get("application");
    return <PortalShell role="FIU" active="applications" pageTitle={reference ? "Request financial data" : "Loan applications"} showRefreshButton={false} compactNav navItems={[
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/fiu/dashboard" },
        { key: "applications", label: "Applications", iconName: "operations", href: "/fiu/applications" },
        { key: "requests", label: "My requests", iconName: "requests", href: "/fiu/requests" },
    ]}>
        {reference ? <RequestForm key={reference} reference={reference} /> :
            <main className="role-dashboard fiu-create-page mx-auto max-w-6xl px-5 py-8">
                <header className="fiu-create-heading"><p className="fiu-create-eyebrow">LENDING</p>
                    <h1>Loan applications</h1><p>Review a submitted application before requesting financial records.</p></header>
                <LoanDesk lender />
            </main>}
    </PortalShell>;
}

function RequestForm({ reference }) {
    const navigate = useNavigate();
    const today = asLocalDateInput(new Date());
    const [application, setApplication] = useState(null);
    const [form, setForm] = useState(initialTerms);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        api("aa", "/aa/applications", { signal: controller.signal }).then(queue => {
            if (controller.signal.aborted) return;
            const row = queue.applications.find(item => item.reference === reference);
            if (row?.requestId) return navigate("/fiu/requests/" + encodeURIComponent(row.requestId), { replace: true });
            if (row?.status !== "UNDER_REVIEW") return setError("Start review from an available application first.");
            setApplication(row);
            setForm(current => ({ ...current, purpose: row.terms.loanType + " loan assessment" }));
        }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
        return () => controller.abort();
    }, [reference, navigate]);

    const updateScope = (scope) => setForm((current) => ({ ...current, dataScopes: current.dataScopes.includes(scope) ? current.dataScopes.filter((item) => item !== scope) : [...current.dataScopes, scope] }));
    const submit = async (event) => {
        event.preventDefault(); setSaving(true); setError("");
        try {
            const created = await api("aa", "/aa/applications/" + encodeURIComponent(reference) + "/request",
                { method: "POST", body: { ...form, purpose: form.purpose.trim() } });
            navigate("/fiu/requests/" + encodeURIComponent(created.requestId));
        } catch (e) { setError(e.message); window.scrollTo({ top: 0 }); }
        finally { setSaving(false); }
    };

    return <main className="role-dashboard fiu-create-page mx-auto max-w-6xl px-5 py-8">
            <button type="button" className="fiu-create-back" onClick={() => navigate("/fiu/applications")}><FiArrowLeft /> Back to applications</button>
            <header className="fiu-create-heading"><p className="fiu-create-eyebrow">NEW DATA REQUEST</p><h1>Create a request</h1><p>The applicant chooses which account to share. Submission sends a consent request.</p></header>
            {error && <div role="alert" className="cc-access-warning">{error}</div>}
            {!application ? !error && <p role="status">Checking the application…</p> : <div className="fiu-compose">
                <form className="fiu-create-card" onSubmit={submit}>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiUser /></span><div><h2>{application.applicant.name}</h2><p>{reference} · {application.terms.loanType} loan</p></div></div>
                    <div className="loan-identity"><strong>PAN {application.applicant.maskedPan}</strong>
                        <span>INR {Number(application.terms.amount).toLocaleString("en-IN")} · {application.terms.tenureMonths} months</span></div>
                </section>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiFileText /></span><div><h2>Purpose and data</h2><p>Request only the information needed for this use.</p></div></div>
                    <div className="fiu-create-fields">
                        <label>Purpose<input required maxLength={160} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="For example, personal loan assessment" /></label>
                        <fieldset><legend>Information requested</legend><div className="fiu-scope-options">{scopes.map((scope) => <label className={`fiu-scope-option ${form.dataScopes.includes(scope) ? "is-selected" : ""}`} key={scope}><input type="checkbox" checked={form.dataScopes.includes(scope)} onChange={() => updateScope(scope)} /><strong>{scope[0] + scope.slice(1).toLowerCase()}</strong></label>)}</div></fieldset>
                    </div>
                </section>
                <section className="fiu-create-section">
                    <div className="fiu-create-section-title"><span><FiCalendar /></span><div><h2>Requested date range</h2><p>Choose the period covered by the customer’s consent.</p></div></div>
                    <div className="fiu-create-fields two-col"><label>From date<input type="date" required max={form.toDate || today} value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} /></label><label>To date<input type="date" required min={form.fromDate || undefined} max={today} value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} /><small className="fiu-date-hint">Today is the latest possible end date.</small></label></div>
                </section>
                <footer className="fiu-create-footer"><p>{form.dataScopes.length ? "The customer can approve or reject this request." : "Select at least one category to continue."}</p><div><button type="button" className="fiu-cancel-button" onClick={() => navigate("/fiu/applications")}>Cancel</button><button type="submit" className="fiu-submit-button" disabled={saving || form.dataScopes.length === 0}><FiCheck />{saving ? "Submitting…" : "Submit request"}</button></div></footer>
            </form>
            <aside className="fiu-preview" aria-label="Request preview">
                <h2>Request summary</h2>
                <dl>
                    <dt>Application</dt><dd>{reference}</dd>
                    <dt>Purpose</dt><dd>{form.purpose.trim() || "Add a purpose"}</dd>
                    <dt>Information requested</dt><dd>{form.dataScopes.map(scope => scope[0] + scope.slice(1).toLowerCase()).join(", ") || "None selected"}</dd>
                    <dt>Requested period</dt><dd>{form.fromDate || "Start"} to {form.toDate || "End"}</dd>
                </dl>
                <h3>What happens next?</h3>
                <p>The customer reviews your request and selects one eligible account. You receive records only after they confirm delivery.</p>
            </aside>
            </div>}
        </main>;
}
