import { useEffect, useState } from "react";
import { api } from "../api";

// A route can reference a request outside the current list. Cancel older reads on navigation.
export default function useRequestDetail(dataRequestId, isDataView = false) {
    const [selected, setSelected] = useState(null);
    const [consent, setConsent] = useState(null);
    const [auditEvents, setAuditEvents] = useState([]);
    const [error, setError] = useState("");
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        if (!dataRequestId) return;
        const controller = new AbortController();
        let deadlineTimer;
        const read = path => api("aa", path, {signal: controller.signal});
        async function loadDetail() {
            setSelected(null);
            setError("");
            setConsent(null);
            setAuditEvents([]);
            try {
                const row = await read("/aa/data-requests/" + encodeURIComponent(dataRequestId));
                if (controller.signal.aborted) return;
                setSelected(row);
                if (!row.consentId || isDataView) return;
                const path = "/aa/consents/" + encodeURIComponent(row.consentId);
                const [grant, events] = await Promise.allSettled([read(path), read(path + "/blockchain-audit")]);
                if (controller.signal.aborted) return;
                if (grant.status === "fulfilled") {
                    const value = grant.value;
                    const expires = Date.parse(value.expiresAt);
                    // Browser timers max out at around 24 days. Recheck longer grants in chunks.
                    function observeExpiry() {
                        if (controller.signal.aborted) return;
                        const remaining = expires - Date.now();
                        if (remaining > 0) deadlineTimer = window.setTimeout(observeExpiry, Math.min(remaining, 2_000_000_000));
                        else setConsent({ ...value, status: "EXPIRED" });
                    }
                    setConsent(value);
                    if (value.status === "ACTIVE" && Number.isFinite(expires)) observeExpiry();
                } else setError("Consent status unavailable. Refresh to check access.");
                if (events.status === "fulfilled") setAuditEvents(events.value);
                else if (grant.status === "fulfilled") setError("Audit history unavailable. Refresh to retry.");
            } catch (e) {
                if (!controller.signal.aborted) setError(e.message);
            }
        }
        const timer = window.setTimeout(loadDetail, 0);
        return () => { window.clearTimeout(timer); window.clearTimeout(deadlineTimer); controller.abort(); };
    }, [dataRequestId, isDataView, revision]);

    return { selected, setSelected, consent, auditEvents, error, refresh: () => setRevision(v => v + 1) };
}
