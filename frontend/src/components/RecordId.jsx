import { useState } from "react";
import { FiCopy, FiCheck } from "react-icons/fi";

export default function RecordId({ value }) {
    const [expanded, setExpanded] = useState(false);
    const [result, setResult] = useState("");
    if (!value) return "—";

    async function copy() {
        try {
            await navigator.clipboard.writeText(value);
            setResult("Copied");
        } catch {
            setExpanded(true);
            setResult("Select the ID to copy manually");
        }
    }

    return <div className="record-id">
        <button type="button" className="record-label" aria-expanded={expanded} title={value}
            onClick={() => setExpanded(!expanded)}>{value}</button>
        <button type="button" className="record-copy" title="Copy ID" aria-label={`Copy ID ${value}`}
            onClick={copy} onBlur={() => setResult("")}>
            {result === "Copied" ? <FiCheck /> : <FiCopy />}
        </button>
        {expanded && <span className="record-full">{value}</span>}
        <span role="status" className={result === "Copied" ? "sr-only" : "record-feedback"}>{result}</span>
    </div>;
}
