import SearchBox from "./SearchBox";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiAlertTriangle, FiLock, FiShield } from "react-icons/fi";
import { api } from "../api";
import "./FinancialReport.css";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const amount = value => value != null && value !== "" && Number.isFinite(Number(value))
    ? currency.format(Number(value)) : "—";
const dateLabel = value => {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN",
        { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
};

// Partner responses may contain JSON strings within the outer envelope.
// Decode only known containers. Never fall back to displaying raw payloads.
function decode(value) {
    const data = typeof value === "string" ? JSON.parse(value) : value;
    if (!data || typeof data !== "object") throw new Error("Invalid report");
    return data;
}

function rows(value, key) {
    if (value == null) return [];
    const block = decode(value);
    const list = Array.isArray(block) ? block : block[key];
    if (!Array.isArray(list) || list.some(row => !row || typeof row !== "object")) throw new Error("Invalid records");
    return list;
}

function parseReport(payload) {
    const data = decode(payload);
    const account = data.account == null ? data : decode(data.account);
    const number = String(account.accountNumber || data.accountNumber || "");
    const loans = rows(data.loans, "loans");
    const transactions = rows(data.transactions, "transactions").map(row => ({
        day: String(row.txnDate || row.date || ""),
        description: String(row.description || "—"),
        type: String(row.type || "—").toUpperCase(),
        amount: row.amount
    })).sort((a, b) => b.day.localeCompare(a.day));
    return {
        account: data.account || number || data.bankName ? {
            bank: String(account.bankName || "—"), suffix: number ? "•••• " + number.slice(-4) : "—",
            ifsc: String(account.ifsc || "—"), balance: amount(account.balance)
        } : null,
        loans, transactions
    };
}

function MonthlyFlow({ transactions }) {
    const months = new Map();
    for (const row of transactions) {
        const month = row.day.slice(0, 7);
        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !["CREDIT", "DEBIT"].includes(row.type)
            || row.amount == null || !Number.isFinite(Number(row.amount))) continue;
        if (!months.has(month)) months.set(month, { CREDIT: 0, DEBIT: 0 });
        months.get(month)[row.type] += Math.round(Math.abs(Number(row.amount)) * 100);
    }
    if (!months.size) return null;
    const peak = Math.max(1, ...[...months.values()].flatMap(pair => Object.values(pair)));
    return <details className="monthly-flow" open>
        <summary>Monthly cash flow</summary>
        <div className="flow-row"><span>Month</span><span>Credits</span><span>Debits</span></div>
        {[...months].reverse().map(([month, pair]) => <div className="flow-row" key={month}>
            <span>{new Date(month + "-01T00:00:00Z").toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })}</span>
            {["CREDIT","DEBIT"].map(type => <div key={type}>
                <span>{amount(pair[type] / 100)}</span>
                <i aria-hidden="true" style={{ "--share": (pair[type] / peak * 100) + "%" }} />
            </div>)}
        </div>)}
    </details>;
}

function Records({ report, scopes }) {
    const [query, setQuery] = useState("");
    const [type, setType] = useState("ALL");
    const [page, setPage] = useState(0);
    const { account, loans, transactions } = report;
    const visible = transactions.filter(row => (type === "ALL" || row.type === type)
        && [row.day, dateLabel(row.day), row.description, row.type, row.amount].join(" ")
            .toLowerCase().includes(query.trim().toLowerCase()));
    const size = 10;
    const start = page * size;
    const sum = category => transactions.filter(t => t.type === category)
        .reduce((total, t) => total + Math.round(Math.abs(Number(t.amount)) * 100), 0) / 100;
    const credits = sum("CREDIT");
    const debits = sum("DEBIT");
    return <div className="cc-report">
        <div className="report-mode"><FiShield /> Financial statement <span>Read-only · At delivery</span></div>
        {account && <section>
            <h3>Account summary</h3>
            <div className="report-scroll"><table aria-label="Account summary">
                <thead><tr><th>Bank</th><th>Account</th><th>IFSC</th><th>Balance at delivery</th></tr></thead>
                <tbody><tr><td data-label="Bank">{account.bank}</td><td data-label="Account">{account.suffix}</td><td data-label="IFSC">{account.ifsc}</td><td data-label="Balance at delivery">{account.balance}</td></tr></tbody>
            </table></div>
        </section>}
        {!account && scopes.includes("ACCOUNT") && <p>Account details were not supplied.</p>}
        {(transactions.length > 0 || scopes.includes("TRANSACTIONS")) && <section>
            <h3>Transactions <small>{transactions.length} records</small></h3>
            {transactions.length === 0 ? <p>No transactions returned for this period.</p> : <>
                <dl className="report-totals">
                    <div><dt>Total credits</dt><dd>{amount(credits)}</dd></div>
                    <div><dt>Total debits</dt><dd>{amount(debits)}</dd></div>
                    <div><dt>Net cash flow</dt><dd>{amount(credits - debits)}</dd></div>
                </dl>
                <MonthlyFlow transactions={transactions} />
                <div className="report-tools">
                    <SearchBox label="Search transactions" placeholder="Search transactions" value={query} onChange={text => { setQuery(text); setPage(0); }} />
                    <select aria-label="Transaction type" value={type} onChange={e => { setType(e.target.value); setPage(0); }}>
                        <option value="ALL">All types</option><option value="CREDIT">Credits</option><option value="DEBIT">Debits</option>
                    </select>
                </div>
                <div className="report-scroll"><table className="report-ledger" aria-label="Transactions">
                    <thead><tr><th>Date</th><th>Description</th><th>Type</th><th>Amount</th></tr></thead>
                    <tbody>{visible.slice(start, start + size).map((row, i) =>
                        <tr key={start + i}><td>{dateLabel(row.day)}</td><td>{row.description}</td>
                            <td><span className="report-type" data-type={row.type}>{row.type}</span></td><td>{amount(row.amount)}</td></tr>)}</tbody>
                </table></div>
                {!visible.length && <p role="status">No matching transactions. Change the search or type.</p>}
                {!!visible.length && <footer><span>{start + 1}–{Math.min(start + size, visible.length)} of {visible.length}</span>
                    <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
                    <button disabled={start + size >= visible.length} onClick={() => setPage(page + 1)}>Next</button></footer>}
            </>}
        </section>}
        {(loans.length > 0 || scopes.includes("LOANS")) && <section>
            <h3>Loan history <small>Bank-reported status</small></h3>
            {!loans.length ? <p>No loan records returned.</p> : <div className="report-scroll"><table aria-label="Loan records">
                <thead><tr><th>Loan type</th><th>Status</th><th>Amount</th></tr></thead>
                <tbody>{loans.map((loan, i) => <tr key={i}><td data-label="Loan type">{String(loan.loanType || "—")}</td>
                    <td data-label="Status"><span className="loan-record-status" data-status={loan.status}>{String(loan.status || "—").replaceAll("_"," ")}</span></td><td data-label="Loan amount">{amount(loan.amount)}</td></tr>)}</tbody>
            </table></div>}
        </section>}
        {!account && !transactions.length && !loans.length && !scopes.length && <p>No records were supplied.</p>}
    </div>;
}

export function ReportAlert({ blocked, retry }) {
    return <div role="alert" className="report-alert">
        {blocked ? <FiLock /> : <FiAlertTriangle />}
        <div><strong>{blocked ? "Report access blocked" : "Report unavailable"}</strong>
            <p>{blocked ? "Consent is no longer active. A new consent is required to view financial records."
                : "We could not verify access or load the report. No records are displayed."}</p>
            {!blocked && retry && <button onClick={retry}>Try again</button>}
        </div>
    </div>;
}

function ReportDecision({ requestId }) {
    const navigate = useNavigate();
    const [loan, setLoan] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        api("aa", "/aa/applications", { signal: controller.signal }).then(queue => {
            if (!controller.signal.aborted) setLoan(queue.applications.find(row => row.requestId === requestId));
        }).catch(() => {
            if (!controller.signal.aborted) setError("Could not load the application. Refresh the report to retry.");
        });
        return () => controller.abort();
    }, [requestId]);

    async function proceed() {
        setBusy(true);
        try {
            if (loan.status === "CONSENT_REQUESTED") {
                await api("aa", "/aa/applications/" + loan.reference + "/review-report", {
                    method: "POST", body: { revision: loan.terms.revision }
                });
            }
            navigate("/fiu/applications?case=" + encodeURIComponent(loan.reference));
        } catch (e) { setError(e.message); setBusy(false); }
    }
    if (error) return <p role="alert" className="cc-access-warning">{error}</p>;
    if (!loan) return null;
    return <div className="loan-report-action"><strong>{loan.reference}</strong>
        <button className="cc-btn primary" disabled={busy} onClick={proceed}>
            {loan.status === "CONSENT_REQUESTED" ? "Confirm report review & continue" : "Return to application"}
        </button></div>;
}

export default function FinancialReport({ request }) {
    const { requestId, consentId, dataScopes } = request;
    const [view, setView] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        let timer;
        let version = 0;
        async function check(open) {
            const current = ++version;
            clearTimeout(timer);
            if (document.hidden) { setView(null); return; }
            try {
                if (open) {
                    const data = await api("aa", "/aa/data-requests/" + encodeURIComponent(requestId) + "/result", { signal });
                    if (signal.aborted || version !== current) return;
                    setView({ report: parseReport(data.responseData) });
                } else {
                    const consent = await api("aa", "/aa/consents/" + encodeURIComponent(consentId), { signal });
                    if (signal.aborted || version !== current) return;
                    if (consent.status !== "ACTIVE" || !consent.expiresAt || !(Date.parse(consent.expiresAt) > Date.now())) {
                        setView({ blocked: true });
                        return;
                    }
                }
                timer = window.setTimeout(() => check(false), 10000);
            } catch (error) {
                if (!signal.aborted && version === current) setView({ blocked: error.status === 403 });
            }
        }
        const resume = () => check(true);
        const hide = () => { version++; clearTimeout(timer); setView(null); };
        const onVisibility = () => document.hidden ? hide() : resume();
        const onShow = event => { if (event.persisted) resume(); };
        document.addEventListener("visibilitychange", onVisibility);
        window.addEventListener("pagehide", hide);
        window.addEventListener("pageshow", onShow);
        resume();
        return () => {
            controller.abort();
            clearTimeout(timer);
            document.removeEventListener("visibilitychange", onVisibility);
            window.removeEventListener("pagehide", hide);
            window.removeEventListener("pageshow", onShow);
        };
    }, [requestId, consentId, attempt]);

    if (!view) return <p role="status" className="fiu-empty-state">Checking report access…</p>;
    if (!view.report) return <ReportAlert blocked={view.blocked} retry={() => { setView(null); setAttempt(attempt + 1); }} />;
    return <><Records report={view.report} scopes={String(dataScopes || "").toUpperCase().split(",").filter(Boolean)} /><ReportDecision requestId={requestId} /></>;
}
