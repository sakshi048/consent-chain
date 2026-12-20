import { useEffect, useState } from "react";
import { MdOutlineAssignment, MdOutlineRequestPage, MdOutlineVerifiedUser, MdOutlineAccountBalance,
    MdOutlineDescription, MdOutlineGavel, MdCheck, MdClose, MdArrowForward, MdRefresh } from "react-icons/md";
import { api } from "../api";
import { journey } from "./journey";

const steps = [
    ["Loan application", MdOutlineAssignment, "The customer chooses a lender, loan amount and repayment term."],
    ["Consent request", MdOutlineRequestPage, "The lender reviews the application and requests specific records for a defined period."],
    ["Customer approval", MdOutlineVerifiedUser, "The customer can approve or decline. Approval alone does not send any records."],
    ["Bank verification", MdOutlineAccountBalance, "The bank checks the linked account. The customer then confirms release."],
    ["Data delivery", MdOutlineDescription, "The lender can view the report while consent is active. Revocation blocks future access."],
    ["Loan decision", MdOutlineGavel, "The lender records a decision. If approved, the customer can review the offer and EMI schedule."]
];
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

function Track({ row, lender, request, onOpen, onRequest }) {
    const [selected, select] = useState(null);
    const [bank, setBank] = useState(null);
    const checkId = !lender && row?.delivery === "CONSENT_APPROVED" ? row.requestId : null;
    useEffect(() => {
        if (!checkId) return;
        const controller = new AbortController();
        const { signal } = controller;
        api("aa", "/aa/data-requests/" + encodeURIComponent(checkId), { signal })
            .then(result => { if (!signal.aborted) setBank(result); })
            .catch(() => { if (!signal.aborted) setBank({ unavailable: true }); });
        return () => controller.abort();
    }, [checkId]);
    const { states, focus, label } = journey(row, request || bank);
    const index = selected ?? focus;
    const showRequest = row?.requestId && index > 0 && index < 5 && onRequest;
    const report = lender && index === 4 && row?.delivery === "DATA_RECEIVED"
        && (!request || request.status === "DATA_RECEIVED");
    const guide = lender && !row;
    const action = guide ? index === steps.length - 1 ? "Start over" : "Next step" : showRequest ? report ? "View report" : lender ? "View request" : "View consent"
        : row ? "Open application" : "Start application";
    const hint = {
        "Under review": lender ? "Review the application before requesting records." : "Your lender is reviewing the application.",
        "Report delivered": lender ? "Open the application to review the report and record a decision." : "Your lender can review the report while consent is active.",
        "Decision pending": lender ? "Record a decision or request more information." : "Your lender has reviewed the report.",
        "Awaiting consent": lender ? "The customer must approve the request before bank verification." : "Check the lender, requested records and dates before deciding.",
        "Approved": lender ? "The offer is ready for the customer." : "Review the sanction letter and EMI schedule before accepting.",
        "Offer accepted": "The customer accepted the offer.",
        "Disbursed (demo)": "Simulated disbursement recorded. No money moved.",
        "Awaiting release": "The bank verified the account. The customer must confirm release before delivery.",
        "Reply needed": lender ? "Waiting for a response from the applicant." : "Open the application to answer your lender’s question.",
        "Consent revoked": "Consent was revoked. The lender cannot reopen the report.",
        "Consent expired": "The consent period has ended. Report access is closed.",
        "Consent declined": "The customer declined this request.",
        "Delivery failed": "Open the request to check the delivery status.",
        "Access unavailable": "Report access could not be confirmed.",
        "Declined": "The lender declined this application. Open the application for details.",
        "Withdrawn": "The applicant withdrew this application.",
        "Offer rejected": "The applicant declined the lender’s offer.",
        "Draft": "Complete your draft and submit it to the lender."
    }[label];
    return <div className="journey-track">
        <ol aria-label={row ? "Application progress" : "How lending works"}>
            {steps.map(([title, Icon], i) => {
                const state = states[i];
                const Mark = state === "done" ? MdCheck : state === "stopped" ? MdClose : Icon;
                return <li key={title} data-state={state}>
                    <button type="button" aria-pressed={index === i} onClick={() => select(i)}
                        aria-current={state === "current" ? "step" : undefined}>
                        <span><Mark aria-hidden="true" /></span>{title}
                        {row && <small className="sr-only">{state}</small>}
                    </button>
                </li>;
            })}
        </ol>
        <div className="journey-insight">
            <div aria-live="polite">
                <strong>{row && index === focus ? label : steps[index][0]}</strong>
                {row && index !== focus && <span className="journey-context"> · {label}</span>}
                <p>{bank?.unavailable && index === 3 ? "Bank review unavailable. Open the consent for the latest status." :
                    (index === focus && hint) || steps[index][2]}</p>
            </div>
            <button type="button" onClick={() => {
                if (guide) select((index + 1) % steps.length);
                else if (showRequest) onRequest(row.requestId, report);
                else onOpen(row?.reference);
            }}>
                {action}<MdArrowForward />
            </button>
        </div>
    </div>;
}

export default function LoanJourney({ lender = false, requests = [], onOpen, onRequest }) {
    const [result, setResult] = useState(null);
    const [attempt, retry] = useState(0);
    const [reference, choose] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        api("aa", "/aa/applications", { signal }).then(data => {
            if (!signal.aborted) setResult({ rows: data.applications });
        }).catch(() => { if (!signal.aborted) setResult({ error: true }); });
        return () => controller.abort();
    }, [attempt]);
    const rows = result?.rows || [];
    const row = rows.find(r => r.reference === reference) || rows[0];
    const refresh = () => { setResult(null); retry(n => n + 1); };
    return <section className="case-journey" aria-label="Loan progress">
        <div className="journey-summary">
            <h2>{lender ? "Application pipeline" : "Your loan journey"}</h2>
            {!result ? <span className="cc-skeleton" role="status" aria-label="Loading applications" /> :
                result.error ? <p role="alert">Applications unavailable.</p> :
                !row ? <p>{lender ? "No applications yet. New submissions will appear here for review." : "No applications yet. Explore each step or start a new application."}</p> : <>
                <strong>{lender ? row.applicant.name : row.terms.fiuId}</strong>
                <p>{row.terms.loanType} · {money.format(row.terms.amount)} · {row.terms.tenureMonths} months</p>
                <select aria-label="Select application" value={row.reference} onChange={event => choose(event.target.value)}>
                    {rows.map(r => <option key={r.reference} value={r.reference}>
                        {lender ? r.applicant.name : r.terms.fiuId} · {r.reference}
                    </option>)}
                </select>
            </>}
            {result && (!lender || result.error) && <button className="journey-refresh" type="button" aria-label="Reload loan progress" onClick={refresh}><MdRefresh /></button>}
        </div>
        {!result ? <span className="cc-skeleton" /> : result.error ? <p>Reload loan progress to try again.</p> :
            <Track key={row?.reference} row={row} lender={lender} request={requests.find(r => r.requestId === row?.requestId)}
                onOpen={onOpen} onRequest={onRequest} />}
    </section>;
}
