import { FiCheck } from "react-icons/fi";
import architecture from "../assets/illustrations/bank-architecture.png";
import ConsentChainLogo from "./ConsentChainLogo";

export default function AuthBrand() {
    return (
        <aside className="auth-login-brand" style={{ "--auth-architecture": `url(${architecture})` }}>
            <div className="auth-login-brand-content">
                <ConsentChainLogo dark />
                <div className="auth-login-message">
                    <p className="auth-login-eyebrow">FINANCIAL DATA CONSENT PLATFORM</p>
                    <h1>Your financial data.<br />Your consent.<br />Your control.</h1>
                    <span className="auth-brand-rule" />
                    <ul>
                        <li><FiCheck /> Review who is asking for access</li>
                        <li><FiCheck /> Choose which account to share</li>
                        <li><FiCheck /> Track access and revoke consent</li>
                    </ul>
                </div>
            </div>
        </aside>
    );
}
