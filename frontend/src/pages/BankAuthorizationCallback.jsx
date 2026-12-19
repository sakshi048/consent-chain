import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { FiAlertCircle, FiCheckCircle, FiClock } from "react-icons/fi";
import PortalShell from "../components/layout/PortalShell";
import "./CustomerWorkspace.css";

export default function BankAuthorizationCallback() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const started = useRef(false);
    const code = params.get("code");
    const state = params.get("state");
    const [message, setMessage] = useState("Completing secure bank connection…");
    const [complete, setComplete] = useState(false);
    const [error, setError] = useState(() => !code || !state
        ? "The bank authorization response is incomplete. Start the connection again."
        : "");

    useEffect(() => {
        if (started.current) return;
        started.current = true;
        if (!code || !state) return;
        api("aa", "/aa/accounts/authorization/exchange", { method: "POST", body: { code, state } })
            .then((account) => {
                setMessage(`${account.bankName} account ending ${account.accountNumberLastFour} connected.`);
                setComplete(true);
                window.history.replaceState({}, "", "/aa/bank-callback");
            })
            .catch((failure) => setError(failure.message));
    }, [code, state]);

    return <PortalShell role="USER" pageTitle="Bank linking" active="accounts" navItems={[
        { key: "dashboard", label: "Dashboard", iconName: "dashboard", href: "/aa/dashboard" },
        { key: "accounts", label: "Linked accounts", iconName: "accounts", href: "/aa/dashboard#accounts" },
    ]}>
        <main className="customer-connection mx-auto max-w-2xl py-12">
            <section className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-900 shadow-sm">
                <div className={`mb-5 grid h-12 w-12 place-items-center rounded-full ${error ? "bg-red-50 text-red-700" : complete ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                    {error ? <FiAlertCircle size={24} /> : complete ? <FiCheckCircle size={24} /> : <FiClock size={24} />}
                </div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[.14em] text-[var(--cc-accent)]">Bank authorization</p>
                <h1 className="text-2xl font-bold">{error ? "Connection needs attention" : complete ? "Account connected" : "Finishing secure connection"}</h1>
                {error ? <p role="alert" className="mt-3 text-sm leading-6 text-red-700">{error}</p> : <p role="status" className="mt-3 text-sm leading-6 text-slate-600">{message}</p>}
                <button className="mt-7 rounded-lg bg-[var(--cc-accent)] hover:bg-[var(--cc-copper-dark)] px-4 py-2.5 text-sm font-semibold text-white" onClick={() => navigate("/aa/dashboard#accounts", { replace: true })}>Return to linked accounts</button>
            </section>
        </main>
    </PortalShell>;
}
