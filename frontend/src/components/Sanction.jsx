import { createPortal } from "react-dom";
import { useState } from "react";
import { FiPrinter } from "react-icons/fi";
import { api } from "../api";
import { BankLogo } from "./BankBrand";
import { hasBankBrand } from "./bankBrandUtils";
import "./Sanction.css";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const inr = value => currency.format(value);

function Payments({ terms, pricing }) {
    return <div className="sanction-pricing">
        <div className="sanction-emi"><span>Monthly EMI</span><strong>{inr(pricing.emi)}</strong>
            <span>{Number(pricing.annualRate).toFixed(2)}% fixed per year · {terms.tenureMonths} months</span></div>
        <dl>{[["Principal",terms.amount],["Total interest",pricing.totalInterest],
            ["Final instalment",pricing.finalPayment],["Total repayment",pricing.totalRepayment]].map(([title,value]) =>
                <div key={title}><dt>{title}</dt><dd>{inr(value)}</dd></div>)}</dl>
    </div>;
}

export function RatePreview({ loan, quote, onQuote }) {
    const [rate, setRate] = useState("");
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    async function calculate(event) {
        event.preventDefault();
        setPending(true);
        setError("");
        try {
            onQuote(await api("aa", "/aa/applications/" + loan.reference + "/quote", {
                method: "POST", body: { revision: loan.terms.revision, annualRate: Number(rate) }
            }));
        } catch (e) { setError(e.message); }
        finally { setPending(false); }
    }
    return <section className="sanction-preview">
        <h3>Set loan terms</h3>
        <form onSubmit={calculate}>
            <label>Fixed annual interest (%)<input type="number" min="0" max="100" step="0.01" required
                disabled={pending} placeholder="Enter rate" value={rate}
                onChange={e => { setRate(e.target.value); onQuote(null); setError(""); }} /></label>
            <button className="cc-btn primary" disabled={pending || !rate}>{pending ? "Calculating…" : "Calculate EMI"}</button>
        </form>
        {error && <p role="alert" className="cc-access-warning">{error}</p>}
        {quote && <div aria-live="polite"><Payments terms={loan.terms} pricing={quote} />
            <p>Monthly reducing balance. The final payment adjusts for rounding. Approval issues a demo sanction letter with these terms.</p></div>}
    </section>;
}

export function Schedule({ reference }) {
    const [rows, setRows] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    async function load() {
        setLoading(true);
        setError("");
        try { setRows(await api("aa", "/aa/applications/" + reference + "/schedule")); }
        catch (e) { setError(e.message); }
        finally { setLoading(false); }
    }
    return <section className="mt-5">
        <button className="cc-btn" disabled={loading} onClick={() => rows.length ? setRows([]) : load()}>
            {loading ? "Loading…" : rows.length ? "Hide schedule" : "View repayment schedule"}</button>
        {error && <p role="alert">{error}</p>}
        {rows.length > 0 && <div className="mt-4 max-h-96 overflow-auto" tabIndex={0}>
            <table className="w-full text-right whitespace-nowrap text-sm">
                <caption className="text-left py-3">Projected payments · {rows.length} months · No collections</caption>
                <thead className="sticky top-0 bg-slate-100"><tr>{["Due date","Principal","Interest","Payment","Balance"].map(x =>
                    <th key={x} className="p-3">{x}</th>)}</tr></thead>
                <tbody>{rows.map(row => <tr key={row.number} className="border-b border-slate-100">
                    <td className="p-3">{row.due}</td>{["principal","interest","payment","balance"].map(k =>
                        <td key={k} className="p-3">{inr(row[k])}</td>)}</tr>)}</tbody>
            </table></div>}
    </section>;
}

export function SanctionLetter({ loan }) {
    const { sanction, terms } = loan;
    if (!sanction) return <p className="loan-help">No sanction letter was issued with this approval.</p>;
    const issued = new Date(sanction.issuedAt).toLocaleDateString("en-IN", { dateStyle: "long" });
    const letter = <section className="sanction-letter" aria-label="Loan sanction letter">
        <header>
            <div>{hasBankBrand(terms.fiuId) ? <BankLogo name={terms.fiuId} /> : <strong>{terms.fiuId}</strong>}</div>
            <div className="letter-reference"><strong>{sanction.number}</strong><span>Issued {issued}</span></div>
        </header>
        <h2>Loan sanction letter</h2>
        <p className="letter-subject">{terms.loanType} loan · {loan.reference} · Academic demo</p>
        <p>Dear {sanction.borrower},</p>
        <p>We have approved your {terms.loanType.toLowerCase()} loan application {loan.reference} for {inr(terms.amount)} on the terms below.</p>
        <Payments terms={terms} pricing={sanction.pricing} />
        <p>Interest is calculated monthly on the outstanding principal. The final instalment includes any rounding adjustment. These figures exclude fees and taxes.</p>
        {loan.decisionNote && <p><strong>Lender message</strong><br />{loan.decisionNote}</p>}
        <p className="letter-signature">{terms.fiuId} · Lending team</p>
        <p className="sanction-disclaimer">ConsentChain academic simulation. This letter does not authorize a transfer of funds or create a repayment obligation.</p>
    </section>;
    return <>
        {letter}
        <button className="cc-btn primary" onClick={() => window.print()}><FiPrinter /> Print / Save PDF</button>
        {createPortal(<div className="sanction-print">{letter}</div>, document.body)}
    </>;
}
