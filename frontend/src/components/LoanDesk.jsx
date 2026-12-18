import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiArrowLeft, FiArrowRight, FiCheck, FiEdit3, FiFileText, FiLock, FiPlus, FiRefreshCw, FiSearch, FiTrash2 } from "react-icons/fi";
import { api } from "../api";
import "./LoanDesk.css";

const endpoint = "/aa/applications";
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0 });
const stages = { DRAFT: "Draft", SUBMITTED: "Submitted", UNDER_REVIEW: "Under review",
    CONSENT_REQUESTED: "Consent requested", WITHDRAWN: "Withdrawn", DECLINED: "Declined" };
const date = value => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

function ApplicationForm({ initial, applicant, lenders, onSave, onBack, busy }) {
    const [terms, setTerms] = useState(initial?.terms || {
        fiuId: lenders.length === 1 ? lenders[0] : "", loanType: "", amount: "", tenureMonths: "",
        monthlyIncome: "", employment: "", purpose: ""
    });
    const field = name => ({ name, required: true, value: terms[name],
        onChange: event => setTerms({ ...terms, [name]: event.target.value }) });
    const select = (name, title, values) => <label>{title}<select {...field(name)}>
        <option value="">Select {title.toLowerCase()}</option>
        {values.map(value => <option key={value}>{value}</option>)}
    </select></label>;
    return <form className="loan-form loan-surface" onSubmit={event => {
        event.preventDefault();
        onSave({ ...terms, amount: Number(terms.amount), tenureMonths: Number(terms.tenureMonths),
            monthlyIncome: Number(terms.monthlyIncome), purpose: terms.purpose.trim() });
    }}>
        <header><h2>{initial ? "Edit draft" : "Apply for a loan"}</h2>
            <p>Save a private draft, then review it before submitting. Use fictional details only.</p></header>
        <div className="loan-identity"><FiLock /><strong>{applicant.name}</strong><span>PAN {applicant.maskedPan}</span></div>
        <div className="loan-fields">
            {select("fiuId", "Lender", lenders)}
            {select("loanType", "Loan type", ["Personal", "Home", "Vehicle", "Education", "Business"])}
            <label>Loan amount (₹)<input {...field("amount")} type="number" min="0.01" max="999999999999.99" step="0.01" placeholder="5,00,000" /></label>
            <label>Tenure (months)<input {...field("tenureMonths")} type="number" min="1" max="480" placeholder="36" /></label>
            {select("employment", "Employment", ["Salaried", "Self-employed", "Student", "Retired", "Other"])}
            <label>Monthly income (₹)<input {...field("monthlyIncome")} type="number" min="0" max="999999999999.99" step="0.01" placeholder="50,000" /></label>
            <label className="loan-wide">Loan purpose<textarea {...field("purpose")} maxLength={240} rows={2} placeholder="What will this loan finance?" /></label>
        </div>
        <footer><button className="cc-btn" type="button" disabled={busy} onClick={onBack}>Cancel</button>
            <button className="cc-btn primary" disabled={busy || !terms.purpose.trim()}>{busy ? "Saving…" : "Save & review"} <FiArrowRight /></button></footer>
    </form>;
}

export default function LoanDesk({ lender = false, onConsents }) {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [query, setQuery] = useState("");
    const [stage, setStage] = useState("ALL");
    const [ref, setRef] = useState("");
    const [editing, setEditing] = useState(false);
    const [declining, setDeclining] = useState(false);
    const [note, setNote] = useState("");
    const rows = data?.applications || [];
    const selected = rows.find(row => row.reference === ref);
    const terms = selected?.terms;
    const filtered = rows.filter(row => (stage === "ALL" || stage === row.status) &&
        [row.reference, row.applicant.name, row.applicant.maskedPan, row.terms.loanType, row.terms.fiuId]
            .join(" ").toLowerCase().includes(query.trim().toLowerCase()));

    const refresh = useCallback(async signal => {
        setError("");
        setBusy(true);
        try {
            const result = await api("aa", endpoint, { signal });
            if (!signal?.aborted) setData(result);
        } catch (e) {
            if (!signal?.aborted) setError(e.message);
        } finally { if (!signal?.aborted) setBusy(false); }
    }, []);
    useEffect(() => {
        const controller = new AbortController();
        const timer = setTimeout(() => refresh(controller.signal), 0);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [refresh]);

    function open(reference = "") {
        setRef(reference); setMessage(""); setError(""); setEditing(false); setDeclining(false); setNote("");
    }

    async function change(action, body) {
        const confirmText = {
            submit: "Send these application details to " + terms?.fiuId + "? Bank data requires separate consent.",
            delete: "Permanently delete this private draft?", withdraw: "Withdraw this application from review?",
            decline: "Send this decline reason to the applicant?"
        };
        if (confirmText[action] && !window.confirm(confirmText[action])) return;
        setBusy(true); setMessage(""); setError("");
        try {
            const path = endpoint + (selected ? "/" + selected.reference : "");
            const result = await api("aa", path + (["save","delete"].includes(action) ? "" : "/" + action), {
                method: action === "delete" ? "DELETE" : action === "save" && selected ? "PUT" : "POST",
                body: action === "delete" ? undefined : body || { revision: terms.revision, note: note.trim() }
            });
            const remaining = rows.filter(row => row.reference !== selected?.reference);
            setData({ ...data, applications: result ? [result, ...remaining] : remaining });
            open(result?.reference);
            setMessage({ save: "Draft saved. Review the details before submitting.", submit: "Application sent to the lender.",
                delete: "Draft deleted.", withdraw: "Application withdrawn.", review: "Review started.", decline: "Application declined." }[action]);
        } catch (e) { setError(e.message); }
        finally { setBusy(false); }
    }

    return <div className="loan-desk">
        {error && <div role="alert" className="cc-access-warning">{error}
            <button className="cc-btn" disabled={busy} onClick={() => { open(); refresh(); }}>Reload applications</button></div>}
        {message && <p role="status" className="loan-success"><FiCheck />{message}</p>}
        {!data ? !error && <p role="status">Loading applications…</p> : editing ?
            <ApplicationForm initial={selected} applicant={data.applicant} lenders={data.lenders} busy={busy}
                onSave={body => change("save", body)} onBack={() => open(ref)} /> : selected ?
            <article className="loan-surface">
                <button className="loan-back" disabled={busy} onClick={() => open()}><FiArrowLeft /> All applications</button>
                <header><span className="loan-status" data-state={selected.status}>{stages[selected.status]}</span>
                    <h2>{terms.loanType} loan · {money.format(terms.amount)}</h2>
                    <p>{selected.reference}</p></header>
                <dl className="loan-facts">
                    {[["Applicant",selected.applicant.name], ["PAN",selected.applicant.maskedPan], ["Lender",terms.fiuId],
                        ["Requested tenure",terms.tenureMonths + " months"], ["Employment",terms.employment],
                        ["Monthly income",money.format(terms.monthlyIncome)], ["Loan purpose",terms.purpose],
                        ["Last updated",date(selected.updatedAt)], ["Decision reason",selected.decisionNote],
                        ["Consent request",selected.requestId]].filter(([,value]) => value).map(([key,value]) =>
                        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
                </dl>
                {selected.status === "DRAFT" && <p className="loan-help">Submitting shares these details with {terms.fiuId}. Your bank records remain private until you approve a separate consent request.</p>}
                {declining && <label>Reason for declining<textarea rows={2} maxLength={240} value={note} onChange={e => setNote(e.target.value)} /></label>}
                <footer>
                    {!lender && selected.status === "DRAFT" && <>
                        <button disabled={busy} className="cc-btn danger" onClick={() => change("delete")}><FiTrash2 /> Delete draft</button>
                        <button disabled={busy} className="cc-btn" onClick={() => setEditing(true)}><FiEdit3 /> Edit</button>
                        <button disabled={busy} className="cc-btn primary" onClick={() => change("submit")}>Submit application <FiArrowRight /></button></>}
                    {!lender && ["SUBMITTED","UNDER_REVIEW"].includes(selected.status) &&
                        <button disabled={busy} className="cc-btn danger" onClick={() => change("withdraw")}>Withdraw application</button>}
                    {lender && selected.status === "SUBMITTED" &&
                        <button disabled={busy} className="cc-btn primary" onClick={() => change("review")}>Start review <FiArrowRight /></button>}
                    {lender && selected.status === "UNDER_REVIEW" && (declining ? <>
                        <button className="cc-btn" disabled={busy} onClick={() => setDeclining(false)}>Cancel</button>
                        <button disabled={busy || !note.trim()} className="cc-btn danger" onClick={() => change("decline")}>Confirm decline</button></> : <>
                        <button className="cc-btn danger" onClick={() => setDeclining(true)}>Decline</button>
                        <button className="cc-btn primary" onClick={() => navigate("/fiu/requests/new?application=" + ref)}>Request financial data <FiArrowRight /></button></>)}
                    {selected.requestId && <button className="cc-btn primary" onClick={() => lender ?
                        navigate("/fiu/requests/" + encodeURIComponent(selected.requestId)) : onConsents(selected.requestId)}>
                        View consent request <FiArrowRight /></button>}
                </footer>
            </article> :
            <>
                <div className="loan-toolbar">
                    <label><FiSearch /><input aria-label="Find an application" type="search" placeholder="Search reference, name or loan type" value={query} onChange={e => setQuery(e.target.value)} /></label>
                    <select aria-label="Application status" value={stage} onChange={e => setStage(e.target.value)}>
                        <option value="ALL">All statuses</option>
                        {Object.entries(stages).filter(([key]) => !lender || key !== "DRAFT").map(([key,text]) => <option key={key} value={key}>{text}</option>)}
                    </select>
                    <button className="cc-btn" disabled={busy} onClick={() => refresh()}><FiRefreshCw /> Refresh</button>
                    {!lender && <button className="cc-btn primary" disabled={busy} onClick={() => { open(); setEditing(true); }}><FiPlus /> Apply for loan</button>}
                </div>
                <section className="loan-surface loan-list">
                    <h2>{lender ? "Incoming applications" : "Application history"} <small>{filtered.length}</small></h2>
                    {filtered.length ? filtered.map(row =>
                        <button className="loan-row" key={row.reference} disabled={busy} onClick={() => open(row.reference)}>
                            <span><strong>{lender ? row.applicant.name : row.terms.fiuId}</strong><small>{row.reference}</small></span>
                            <span>{row.terms.loanType}<small>{date(row.submittedAt || row.updatedAt)}</small></span>
                            <strong>{money.format(row.terms.amount)}</strong>
                            <span className="loan-status" data-state={row.status}>{stages[row.status]}</span><FiArrowRight />
                        </button>) : <div className="loan-empty"><FiFileText /><strong>{rows.length ? "No matching applications" : "No applications yet"}</strong>
                            <p>{rows.length ? "Try another search or status." : lender ? "Applications submitted to your institution will appear here." : "Start a draft and review it before sending it to a lender."}</p></div>}
                </section>
            </>}
    </div>;
}
