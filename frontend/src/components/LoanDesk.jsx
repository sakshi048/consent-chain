import { money, stages, date, deliveryLabels, statusLabel } from "./loanDisplay";
import LenderQueue from "./LenderQueue";
import SearchBox from "./SearchBox";
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { FiArrowLeft, FiArrowRight, FiCheck, FiEdit3, FiFileText, FiLock, FiPlus, FiRefreshCw, FiTrash2 } from "react-icons/fi";
import { api } from "../api";
import "./LoanDesk.css";
import { RatePreview, SanctionLetter, Schedule } from "./Sanction";

const endpoint = "/aa/applications";
const activities = {
    disburse: "Lender simulated disbursement", "accept-offer": "Applicant accepted the offer", "reject-offer": "Applicant rejected the offer",
    submit: "Application submitted", review: "Lender started review", request: "Financial data requested",
    "review-report": "Lender confirmed report review", ask: "Lender requested information",
    reply: "Applicant replied", approve: "Loan approved", decline: "Application declined", withdraw: "Application withdrawn"
};
const prompts = { approve: "Approval message", decline: "Reason for declining", ask: "Question for the applicant", reply: "Your reply" };
const buttons = { approve: "Confirm approval", decline: "Confirm decline", ask: "Send question", reply: "Send reply" };
const blocked = ["REJECTED","REVOKED","EXPIRED","UNAVAILABLE","FULFILLMENT_FAILED"];
const when = value => new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function Progress({ row, lender }) {
    const history = row.history || [];
    const terminal = ["APPROVED","DISBURSED","OFFER_ACCEPTED","OFFER_REJECTED","DECLINED","WITHDRAWN"].includes(row.status);
    const stopped = blocked.includes(row.delivery);
    const hint = {
        SUBMITTED: lender ? "Start review to assess this application." : "Your lender has received the application.",
        UNDER_REVIEW: lender ? "Review the details before requesting financial data." : "Your lender is reviewing your details.",
        CONSENT_REQUESTED: row.delivery === "DATA_RECEIVED" ?
            (lender ? "Open the report and confirm your review to make a decision." : "Your lender can now review the report.") :
            (lender ? "Check the linked consent request for delivery updates." : "Open the consent request to check the next step."),
        REPORT_REVIEWED: lender ? "Record a decision or ask the applicant for clarification." : "Your lender has reviewed the report. A decision is pending.",
        NEEDS_INFO: lender ? "Waiting for the applicant to reply." : "Read the latest question below and send your reply.",
        DISBURSED: "Simulated disbursement recorded. No money moved. View the projected repayment schedule below.",
        OFFER_ACCEPTED: "Offer accepted. Awaiting simulated disbursement by the lender.",
        OFFER_REJECTED: "The applicant rejected the offer. This case is closed.",
        APPROVED: "Approved for " + money.format(row.terms.amount) + " over " + row.terms.tenureMonths + " months. No funds have been disbursed.",
        DECLINED: "The lender declined this application.", WITHDRAWN: "The applicant withdrew this application."
    };
    return <section className="loan-progress" aria-label="Application progress">
        <div className="loan-outcome" data-state={row.status}>
            <strong>{statusLabel(row)}</strong><p>{hint[row.status]}</p>
            {row.decisionNote && <p>{row.decisionNote}</p>}
            {!terminal && stopped && <p>{deliveryLabels[row.delivery]}. Approval requires a delivered report with active consent.</p>}
        </div>
        <h3>Application history</h3>
        <ol>{[...history].reverse().map((item,i) => <li key={history.length-i}>
            <strong>{activities[item.action]}</strong><time dateTime={item.recordedAt}>{when(item.recordedAt)}</time>
            {item.note && <p>{item.note}</p>}
        </li>)}
        {row.submittedAt && !history.some(item => item.action === "submit") &&
            <li>Application submitted<time>{when(row.submittedAt)}</time></li>}</ol>
    </section>;
}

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
    const [step, go] = useState(0);
    const steps = ["Loan details", "Income & purpose", "Review"];
    const summary = [
        ["Lender", terms.fiuId], ["Loan type", terms.loanType], ["Loan amount", money.format(terms.amount)],
        ["Tenure", terms.tenureMonths + " months"], ["Employment", terms.employment],
        ["Monthly income", money.format(terms.monthlyIncome)], ["Purpose", terms.purpose]
    ];
    return <form className="loan-form loan-surface" onSubmit={event => {
        event.preventDefault();
        if (step < 2) {
            if (step === 1 && !terms.purpose.trim()) return;
            go(step + 1);
            return;
        }
        onSave({ ...terms, amount: Number(terms.amount), tenureMonths: Number(terms.tenureMonths),
            monthlyIncome: Number(terms.monthlyIncome), purpose: terms.purpose.trim() });
    }}>
        <header><h2>{initial ? "Edit draft" : "Apply for a loan"}</h2>
            <p>Save a private draft before submitting it to your lender.</p></header>
        <ol className="application-steps" aria-label="Application steps">
            {steps.map((label, index) => <li key={label} aria-current={step === index ? "step" : undefined}>
                <button type="button" disabled={busy || index >= step} onClick={() => go(index)}>
                    <span>{index < step ? <FiCheck /> : index + 1}</span>{label}
                </button>
            </li>)}
        </ol>
        <div className="loan-identity"><FiLock /><strong>{applicant.name}</strong><span>PAN {applicant.maskedPan}</span></div>
        <h3 className="application-part" aria-live="polite">Step {step + 1} of 3 · {steps[step]}</h3>
        {step === 2 ? <dl className="loan-facts application-review">
            {summary.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl> : <div className="loan-fields" key={step}>
            {step === 0 ? <>
            {select("fiuId", "Lender", lenders)}
            {select("loanType", "Loan type", ["Personal", "Home", "Vehicle", "Education", "Business"])}
            <label>Loan amount (₹)<input {...field("amount")} type="number" min="0.01" max="999999999999.99" step="0.01" placeholder="5,00,000" /></label>
            <label>Tenure (months)<input {...field("tenureMonths")} type="number" min="1" max="480" placeholder="36" /></label>
            </> : <>
            {select("employment", "Employment", ["Salaried", "Self-employed", "Student", "Retired", "Other"])}
            <label>Monthly income (₹)<input {...field("monthlyIncome")} type="number" min="0" max="999999999999.99" step="0.01" placeholder="50,000" /></label>
            <label className="loan-wide">Loan purpose<textarea {...field("purpose")} maxLength={240} rows={2} placeholder="What will this loan finance?" /></label>
            </>}
        </div>}
        {step === 1 && terms.purpose && !terms.purpose.trim() && <p role="alert">Enter the purpose of your loan.</p>}
        <footer>
            <button className="cc-btn" type="button" disabled={busy} onClick={onBack}>Cancel</button>
            {step > 0 && <button className="cc-btn" type="button" disabled={busy} onClick={() => go(step - 1)}>Back</button>}
            <button className="cc-btn primary" type="submit" disabled={busy || (step > 0 && !terms.purpose.trim())}>
                {busy ? "Saving…" : ["Continue", "Review details", "Save draft"][step]} <FiArrowRight />
            </button>
        </footer>
    </form>;
}

export default function LoanDesk({ lender = false, startNew = false, initialReference = "", onConsents }) {
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [query, setQuery] = useState("");
    const [stage, setStage] = useState("ALL");
    const [params] = useSearchParams();
    const [ref, setRef] = useState(initialReference || params.get("case") || "");
    const [editing, setEditing] = useState(startNew && !lender);
    const [action, setAction] = useState("");
    const [quote, setQuote] = useState(null);
    const [note, setNote] = useState("");
    const rows = data?.applications || [];
    const selected = rows.find(row => row.reference === ref);
    const terms = selected?.terms;
    const matches = rows.filter(row =>
        [row.reference, row.applicant.name, row.applicant.maskedPan, row.terms.loanType, row.terms.fiuId]
            .join(" ").toLowerCase().includes(query.trim().toLowerCase()));

    const filtered = stage === "ALL" ? matches : matches.filter(row => stage === row.status);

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
        setRef(reference); setMessage(""); setError(""); setEditing(false); setAction(""); setNote(""); setQuote(null);
    }

    async function change(action, body) {
        const confirmText = {
            submit: "Send these application details to " + terms?.fiuId + "? Bank data requires separate consent.",
            delete: "Permanently delete this private draft?", withdraw: "Withdraw this application from review?",
            disburse: "Record simulated disbursement and start the repayment schedule? No money will move.",
            "accept-offer": "Accept the amount, rate and repayment terms shown in this demo letter? This choice is final.",
            "reject-offer": "Reject this offer and close the application? This choice is final.",
            approve: "Approve " + money.format(terms?.amount || 0) + " for " + terms?.tenureMonths + " months at " + quote?.annualRate + "% per year? This decision is final.",
            decline: "Send this decline reason to the applicant?"
        };
        if (confirmText[action] && !window.confirm(confirmText[action])) return;
        setBusy(true); setMessage(""); setError("");
        try {
            const path = endpoint + (selected ? "/" + selected.reference : "");
            const result = await api("aa", path + (["save","delete"].includes(action) ? "" : "/" + action), {
                method: action === "delete" ? "DELETE" : action === "save" && selected ? "PUT" : "POST",
                body: action === "delete" ? undefined : body || { revision: terms.revision, note: note.trim(), ...(action === "approve" ? { annualRate: quote.annualRate } : {}) }
            });
            const remaining = rows.filter(row => row.reference !== selected?.reference);
            setData({ ...data, applications: result ? [result, ...remaining] : remaining });
            open(result?.reference);
            setMessage({ disburse: "Simulated disbursement recorded.", "accept-offer": "Offer accepted.", "reject-offer": "Offer rejected.", save: "Draft saved. Review the details before submitting.", submit: "Application sent to the lender.",
                delete: "Draft deleted.", withdraw: "Application withdrawn.", review: "Review started.", approve: "Loan approved.", ask: "Question sent.", reply: "Reply sent.", decline: "Application declined." }[action]);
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
                <header><span className="loan-status" data-state={selected.status}>{statusLabel(selected)}</span>
                    <h2>{terms.loanType} loan · {money.format(terms.amount)}</h2>
                    <p>{selected.reference}</p></header>
                <dl className="loan-facts">
                    {[["Applicant",selected.applicant.name], ["PAN",selected.applicant.maskedPan], ["Lender",terms.fiuId],
                        ["Requested tenure",terms.tenureMonths + " months"], ["Employment",terms.employment],
                        ["Monthly income",money.format(terms.monthlyIncome)], ["Loan purpose",terms.purpose],
                        ["Last updated",date(selected.updatedAt)], ["Financial data",deliveryLabels[selected.delivery]],
                        ["Consent request",selected.requestId]].filter(([,value]) => value).map(([key,value]) =>
                        <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}
                </dl>
                {selected.status === "DRAFT" && <p className="loan-help">Submitting shares these details with {terms.fiuId}. Your bank records remain private until you approve a separate consent request.</p>}
                {selected.status !== "DRAFT" && <Progress row={selected} lender={lender} />}
                {["APPROVED","DISBURSED","OFFER_ACCEPTED","OFFER_REJECTED"].includes(selected.status) && <SanctionLetter loan={selected} />}
                {selected.status === "DISBURSED" && <Schedule reference={ref} />}
                {action === "approve" && <RatePreview loan={selected} quote={quote} onQuote={setQuote} />}
                {action && <div className="loan-compose">
                    <label>{prompts[action]}<textarea autoFocus rows={3} maxLength={240} value={note} onChange={e => setNote(e.target.value)} /></label>
                    <small>Visible to both parties. Keep bank details, passwords and OTPs private. {note.length}/240</small>
                </div>}
                <footer>
                    {lender && selected.status === "OFFER_ACCEPTED" &&
                        <button className="cc-btn positive" disabled={busy} onClick={() => change("disburse")}>Simulate disbursement</button>}
                    {!lender && selected.status === "APPROVED" && selected.sanction && <>
                        <button className="cc-btn danger" disabled={busy} onClick={() => change("reject-offer")}>Reject offer</button>
                        <button className="cc-btn positive" disabled={busy} onClick={() => change("accept-offer")}>Accept offer</button>
                    </>}
                    {!lender && selected.status === "DRAFT" && <>
                        <button disabled={busy} className="cc-btn danger" onClick={() => change("delete")}><FiTrash2 /> Delete draft</button>
                        <button disabled={busy} className="cc-btn" onClick={() => setEditing(true)}><FiEdit3 /> Edit</button>
                        <button disabled={busy} className="cc-btn primary" onClick={() => change("submit")}>Submit application <FiArrowRight /></button></>}
                    {!lender && ["SUBMITTED","UNDER_REVIEW"].includes(selected.status) &&
                        <button disabled={busy} className="cc-btn danger" onClick={() => change("withdraw")}>Withdraw application</button>}
                    {lender && selected.status === "SUBMITTED" &&
                        <button disabled={busy} className="cc-btn primary" onClick={() => change("review")}>Start review <FiArrowRight /></button>}
                    {action ? <>
                        <button className="cc-btn" disabled={busy} onClick={() => open(ref)}>Cancel</button>
                        <button disabled={busy || !note.trim() || (action === "approve" && !quote)} className={"cc-btn " + (action === "decline" ? "danger" : "positive")}
                            onClick={() => change(action)}>{buttons[action]}</button>
                    </> : <>
                        {selected.status !== "DRAFT" && <button className="cc-btn" disabled={busy} onClick={() => refresh()}><FiRefreshCw /> Refresh</button>}
                        {lender && (["UNDER_REVIEW","REPORT_REVIEWED","NEEDS_INFO"].includes(selected.status) ||
                            (selected.status === "CONSENT_REQUESTED" && blocked.includes(selected.delivery))) &&
                            <button disabled={busy} className="cc-btn danger" onClick={() => setAction("decline")}>Decline</button>}
                        {lender && selected.status === "UNDER_REVIEW" &&
                            <button disabled={busy} className="cc-btn primary" onClick={() => navigate("/fiu/requests/new?application=" + ref)}>Request financial data <FiArrowRight /></button>}
                        {!lender && selected.status === "NEEDS_INFO" &&
                            <button disabled={busy} className="cc-btn primary" onClick={() => setAction("reply")}>Reply to lender</button>}
                        {lender && selected.delivery === "DATA_RECEIVED" && ["CONSENT_REQUESTED","REPORT_REVIEWED"].includes(selected.status) &&
                            <button disabled={busy} className="cc-btn primary" onClick={() => navigate("/fiu/requests/" + encodeURIComponent(selected.requestId) + "/data")}>Review report</button>}
                        {lender && selected.status === "REPORT_REVIEWED" && selected.delivery === "DATA_RECEIVED" && <>
                            <button disabled={busy} className="cc-btn" onClick={() => setAction("ask")}>Ask for information</button>
                            <button disabled={busy} className="cc-btn positive" onClick={() => setAction("approve")}><FiCheck /> Approve loan</button>
                        </>}
                    </>}
                    {!action && selected.requestId && <button className="cc-btn" onClick={() => lender ?
                        navigate("/fiu/requests/" + encodeURIComponent(selected.requestId)) : onConsents(selected.requestId)}>
                        View consent request <FiArrowRight /></button>}
                </footer>
            </article> : lender ?
            <LenderQueue rows={matches} visible={filtered} total={rows.length}
                busy={busy} query={query} setQuery={setQuery} stage={stage} setStage={setStage} refresh={refresh} open={open} /> :
            <>
                <div className="loan-toolbar">
                    <SearchBox label="Find an application" placeholder="Search reference, name or loan type" value={query} onChange={setQuery} />
                    <select aria-label="Application status" value={stage} onChange={e => setStage(e.target.value)}>
                        <option value="ALL">All statuses</option>
                        {Object.entries(stages).map(([key,text]) => <option key={key} value={key}>{text}</option>)}
                    </select>
                    <button className="cc-btn" disabled={busy} onClick={() => refresh()}><FiRefreshCw /> Refresh</button>
                    <button className="cc-btn primary" disabled={busy} onClick={() => { open(); setEditing(true); }}><FiPlus /> Apply for loan</button>
                </div>
                <section className="loan-surface loan-list">
                    <h2>Application history <small>{filtered.length}</small></h2>
                    {filtered.length ? filtered.map(row =>
                        <button className="loan-row" key={row.reference} disabled={busy} onClick={() => open(row.reference)}>
                            <span><strong>{row.terms.fiuId}</strong><small>{row.reference}</small></span>
                            <span>{row.terms.loanType}<small>{date(row.submittedAt || row.updatedAt)}</small></span>
                            <strong>{money.format(row.terms.amount)}</strong>
                            <span className="loan-status" data-state={row.status}>{statusLabel(row)}</span><FiArrowRight />
                        </button>) : <div className="loan-empty"><FiFileText /><strong>{rows.length ? "No matching applications" : "No applications yet"}</strong>
                            <p>{rows.length ? "Try another search or status." : "Start a draft and review it before sending it to a lender."}</p></div>}
                </section>
            </>}
    </div>;
}
