import { useState } from "react";
import { api } from "../api";

export default function ProofCheck({ consentId, eventType }) {
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    async function verify() {
        setLoading(true);
        try {
            const rows = await api("aa", "/aa/consents/" + encodeURIComponent(consentId) + "/blockchain-audit");
            setResult(rows.find(r => r.eventType === eventType) || { message: "No event found for this record." });
        } catch { setResult({ message: "Unable to retrieve proof. Check service availability." }); }
        finally { setLoading(false); }
    }
    const valid = result?.verifiedOnChain && result.currentTermsMatch === true;
    return <div className="min-w-44 max-w-xs whitespace-normal">
        <button className="cc-btn" disabled={loading} onClick={verify}>{loading ? "Checking…" : "Verify proof"}</button>
        {result && !loading && <p role="status" className={valid ? "text-emerald-800" : "text-amber-900"}>{result.message}</p>}
    </div>;
}
