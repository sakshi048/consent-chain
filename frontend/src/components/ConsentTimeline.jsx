import { useEffect, useState } from "react";
import { api } from "../api";
import "./ConsentTimeline.css";

const labels = {
    REPORT_ACCESS_DENIED: "Report access attempt blocked",
    CONSENT_CREATED: "Consent requested",
    APPROVAL_REQUESTED: "Approval sent for bank confirmation",
    CONSENT_APPROVED: "Bank confirmed consent",
    CONSENT_REJECTED: "Consent rejected",
    CONSENT_EXPIRED: "Consent expired",
    DELIVERY_REQUESTED: "Data delivery requested",
    DELIVERY_FAILED: "Delivery failed",
    DATA_DELIVERED: "Recipient confirmed delivery",
    CONSENT_REVOKED: "Future access blocked by ConsentChain",
    REVOCATION_CONFIRMED: "Bank confirmed revocation",
};

export default function ConsentTimeline({ consentId, revision, onChange }) {
    const [state, setState] = useState(null);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        let timer;
        async function load() {
            try {
                const data = await api("aa", "/aa/consents/" + encodeURIComponent(consentId) + "/activity",
                    { signal: controller.signal });
                if (controller.signal.aborted) return;
                setState({ consentId, data });
                onChange?.(data);
                if ([data.registration, data.revocation].some(s => ["PENDING", "RETRY", "PROCESSING"].includes(s))) {
                    timer = setTimeout(load, 3500);
                }
            } catch (error) {
                if (!controller.signal.aborted) setState({ consentId, error: error.message });
            }
        }
        void load();
        return () => { controller.abort(); clearTimeout(timer); };
    }, [consentId, revision, attempt, onChange]);

    if (!consentId) return null;
    const current = state?.consentId === consentId ? state : null;
    const events = current?.data?.events;
    const sync = [current?.data?.revocation, current?.data?.registration].find(value => value && value !== "NONE");
    return <section className="cc-history" aria-label="Consent timeline">
        <header><strong>Consent timeline</strong><button type="button" onClick={() => setAttempt(n => n + 1)}>Refresh</button></header>
        {events?.some(event => event.action === "REPORT_ACCESS_DENIED") &&
            <p className="cc-access-warning" role="alert">A report access attempt was blocked because consent was inactive. No records were returned for that attempt.</p>}
        {!current ? <p>Loading activity…</p> : current.error ? <p role="alert">{current.error}</p> :
            events?.length ? <ol>{events.map(({action, timestamp}, index) =>
                <li key={index}><span>{labels[action] || action}</span>
                    <time dateTime={timestamp}>{new Date(timestamp).toLocaleString("en-IN")}</time></li>)}</ol>
                : <p>No recorded timeline events for this consent.</p>}
        {sync && <p role="status">Bank synchronization · {sync === "FAILED" ? "Needs administrator attention" : sync.toLowerCase()}</p>}
    </section>;
}
