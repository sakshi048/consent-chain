import { useMemo, useState } from "react";
import { riskSignals } from "./risk";

export default function RiskPanel({ data, open }) {
    const [urgent, setUrgent] = useState(false);
    const [query, setQuery] = useState("");
    const signals = useMemo(() => riskSignals(data), [data]);
    const rows = signals.filter(r => (!urgent || r.urgent) &&
        (r.title + " " + r.reference).toLowerCase().includes(query.trim().toLowerCase()));
    return <article className="admin-panel operations-alerts p-5">
        <h2 className="font-semibold">Security & operations alerts <span className="operations-count">{signals.length}</span></h2>
        <p className="text-sm text-slate-600 my-2">Failed revocations and three or more attempts per reference get priority. Counts reflect loaded records.</p>
        <div className="flex flex-wrap items-center gap-3 my-4">
            <input type="search" className="border rounded-lg p-2 max-w-full" aria-label="Filter alerts" placeholder="Search alerts or reference" value={query} onChange={e => setQuery(e.target.value)} />
            <label><input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} /> Priority only</label>
        </div>
        <div className="max-h-80 overflow-auto">
            {!rows.length && <p role="status">No matching alerts in the loaded records.</p>}
            {rows.map((r,i) => <div key={i} className="ops-signal flex flex-wrap items-center justify-between gap-3 py-3 border-t border-slate-100" data-priority={r.urgent}>
                <div className="min-w-0 break-all"><strong className={r.urgent ? "text-red-800" : "text-amber-800"}>{r.urgent ? "Priority" : "Review"} · {r.title}</strong>
                    <p className="text-xs text-slate-600">{r.reference} · {r.count} attempts {r.time && " · " + new Date(r.time).toLocaleString("en-IN")}</p></div>
                <button className="cc-btn" onClick={() => open(r.section)}>Open records</button>
            </div>)}
        </div>
    </article>;
}
