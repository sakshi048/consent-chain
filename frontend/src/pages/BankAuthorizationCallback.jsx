import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";

export default function BankAuthorizationCallback() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const started = useRef(false);
    useEffect(() => {
        if (started.current) return;
        started.current = true;
        const code = params.get("code");
        const state = params.get("state");
        // The authorization code is single-use. Never retain it in the history entry.
        window.history.replaceState(window.history.state, "", "/aa/bank-callback");
        const finish = result => {
            if (window.location.pathname === "/aa/bank-callback") {
                navigate("/aa/dashboard#accounts", { replace: true, state: { bankResult: result } });
            }
        };
        if (params.get("cancelled") === "1") {
            finish({ notice: "Bank connection cancelled. No new account was linked." });
        } else if (!code || !state) {
            finish({ error: "Bank confirmation is incomplete. Start linking again." });
        } else {
            api("aa", "/aa/accounts/authorization/exchange", { method: "POST", body: { code, state } })
                .then(account => {
                    if (!account?.id || !account.accountNumberLastFour) throw new Error("Check your linked accounts before trying again.");
                    finish({ notice: account.bankName + " ending " + account.accountNumberLastFour + " linked. No records were shared." });
                })
                .catch(error => finish({ error: error.message }));
        }
    }, [params, navigate]);
    return <main className="grid min-h-screen place-items-center bg-teal-50 text-teal-950">
        <p role="status">Confirming your bank connection…</p>
    </main>;
}
