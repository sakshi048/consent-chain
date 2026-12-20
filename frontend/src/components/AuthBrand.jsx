import { useRef, useState } from "react";
import { FiHelpCircle, FiPause, FiPlay, FiX } from "react-icons/fi";
import ConsentChainLogo from "./ConsentChainLogo";
import ConsentNetwork, { FlowWaves } from "./ConsentNetwork";
import "./AuthPages.css";

function ConsentStory() {
    const [paused, setPaused] = useState(false);
    const label = paused ? "Play illustration" : "Pause illustration";

    return (
        <aside className="auth-story" data-paused={paused} aria-label="How consent works">
            <ConsentChainLogo dark />
            <button type="button" className="auth-motion" aria-label={label} title={label} onClick={() => setPaused(!paused)}>
                {paused ? <FiPlay /> : <FiPause />}
            </button>
            <ConsentNetwork />
            <p className="auth-tagline">Your data. Your consent. <span>Your control.</span></p>
            <FlowWaves />
        </aside>
    );
}

function SignInHelp() {
    const dialog = useRef(null);
    return <>
        <button type="button" className="auth-help" onClick={() => dialog.current.showModal()} aria-haspopup="dialog">
            <FiHelpCircle aria-hidden="true" /> Help
        </button>
        <dialog className="auth-help-dialog" ref={dialog} aria-labelledby="account-help-title">
            <button type="button" aria-label="Close help" onClick={() => dialog.current.close()}><FiX /></button>
            <h2 id="account-help-title">Which account should I use?</h2>
            <dl>
                <dt>FIP / FIU</dt><dd>Bank and lender staff use their institution ID and staff login.</dd>
                <dt>Customer</dt><dd>Use your ConsentChain username to manage your accounts and sharing requests.</dd>
                <dt>Admin</dt><dd>Use your administrator credentials to review platform activity and audit logs.</dd>
            </dl>
            <h3>Sharing financial records</h3>
            <p>Review the lender’s request, choose a linked account and confirm delivery. Revoking consent blocks future access to the report.</p>
        </dialog>
    </>;
}

export default function AuthBrand({ children, signup = false }) {
    return (
        <main className="auth-screen">
            <ConsentStory />
            <section className="auth-panel" aria-label={signup ? "Create a ConsentChain account" : "ConsentChain sign in"}>
                <header><ConsentChainLogo size="compact" /><SignInHelp /></header>
                <div className={signup ? "auth-content auth-register" : "auth-content"}>{children}</div>
            </section>
        </main>
    );
}
