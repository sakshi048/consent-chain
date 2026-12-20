import { money, stages, date, statusLabel } from "./loanDisplay";
import { MdOutlineAssignment, MdOutlineRequestPage, MdOutlineVerifiedUser, MdOutlineAccountBalance,
    MdOutlineDescription, MdOutlineGavel, MdCheck, MdClose } from "react-icons/md";
import { FiArrowRight, FiBriefcase, FiCalendar, FiFileText, FiRefreshCw, FiTrendingUp } from "react-icons/fi";
import RecordId from "./RecordId";
import SearchBox from "./SearchBox";
import { journey } from "./journey";
import "./LenderQueue.css";

const milestones = [
    ["Application", MdOutlineAssignment], ["Request", MdOutlineRequestPage],
    ["Consent", MdOutlineVerifiedUser], ["Bank check", MdOutlineAccountBalance],
    ["Delivery", MdOutlineDescription], ["Decision", MdOutlineGavel]
];
const quickStages = ["ALL", "SUBMITTED", "UNDER_REVIEW", "CONSENT_REQUESTED", "REPORT_REVIEWED"];

function ApplicationTrack({ row }) {
    const { states } = journey(row);
    return <ol className="lender-track" aria-label="Application progress">
        {milestones.map(([label, Icon], i) => {
            const state = states[i];
            const stepLabel = i === 1 && !row.requestId ? "Review" : label;
            const Mark = state === "done" ? MdCheck : state === "stopped" ? MdClose : Icon;
            return <li key={label} data-step={state} aria-current={state === "current" ? "step" : undefined}>
                <span><Mark aria-hidden="true" /></span>{stepLabel}<span className="sr-only"> {state}</span>
            </li>;
        })}
    </ol>;
}

export default function LenderQueue({ rows, total, visible, busy,
    query, setQuery, stage, setStage, refresh, open }) {
    const options = Object.entries(stages).filter(([key]) => key !== "DRAFT");
    return <section className="lender-queue" aria-label="Loan applications" aria-busy={busy}>
        <div className="lender-tools">
            <h2 aria-live="polite">Application queue <span>{visible.length}</span></h2>
            <SearchBox label="Find an application" placeholder="Name, reference or loan type" value={query} onChange={setQuery} />
            <button type="button" className="cc-btn" disabled={busy} onClick={() => refresh()}><FiRefreshCw /> Refresh</button>
        </div>
        <div className="lender-filters" role="group" aria-label="Filter applications by status">
            {quickStages.map(key => <button key={key} type="button" aria-pressed={key === stage} onClick={() => setStage(key)}>
                {key === "ALL" ? "All" : stages[key]} <span>{key === "ALL" ? rows.length : rows.filter(row => row.status === key).length}</span>
            </button>)}
            <select aria-label="Application status" value={stage}
                onChange={event => setStage(event.target.value)}>
                <option value="ALL">All statuses</option>
                {options.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
            </select>
        </div>
        {visible.map(row => {
            const { terms, applicant, reference } = row;
            const initials = (applicant.name || "").trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
            return <article className="lender-case" key={reference}>
                <header>
                    <span className="lender-monogram" aria-hidden="true">{initials}</span>
                    <div className="lender-person"><h3>{applicant.name}</h3><RecordId value={reference} /></div>
                    <div className="lender-meta"><time dateTime={row.submittedAt || row.updatedAt}>{row.submittedAt ? "Submitted" : "Updated"} {date(row.submittedAt || row.updatedAt)}</time>
                    <span className="loan-status" data-state={row.status} data-delivery={row.status === "CONSENT_REQUESTED" ? row.delivery : undefined}>{statusLabel(row)}</span></div>
                </header>
                <dl className="lender-terms">
                    <div><dt><FiBriefcase /> Loan type</dt><dd>{terms.loanType}</dd></div>
                    <div><dt><MdOutlineAccountBalance /> Requested amount</dt><dd>{money.format(terms.amount)}</dd></div>
                    <div><dt><FiCalendar /> Tenure</dt><dd>{terms.tenureMonths} months</dd></div>
                    <div><dt><FiTrendingUp /> Monthly income</dt><dd>{money.format(terms.monthlyIncome)}</dd></div>
                </dl>
                <p className="lender-purpose"><strong>Purpose</strong> {terms.purpose}</p>
                <div className="lender-route">
                    <ApplicationTrack row={row} />
                    <button type="button" className="loan-row lender-open" disabled={busy} onClick={() => open(reference)}
                        aria-label={"Open application for " + applicant.name + ", " + reference}>Open application <FiArrowRight /></button>
                </div>
            </article>;
        })}
        {!visible.length && <div className="loan-empty" role="status">
            <FiFileText /><strong>{total ? "No matching applications" : "No applications yet"}</strong>
            {total ? <button type="button" onClick={() => { setQuery(""); setStage("ALL"); }}>Clear filters</button>
                : <p>New applications will appear here when customers submit them.</p>}
        </div>}
    </section>;
}
