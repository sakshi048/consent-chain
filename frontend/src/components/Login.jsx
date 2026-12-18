import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiArrowRight, FiBriefcase, FiEye, FiEyeOff, FiLock, FiShield, FiUser } from "react-icons/fi";
import { api } from "../api";
import { setSession, homeFor } from "../session";
import AuthBrand from "./AuthBrand";
import ConsentChainLogo from "./ConsentChainLogo";
import "./AuthPages.css";

const Login = () => {
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);
    const [mode, setMode] = useState(() => new URLSearchParams(window.location.search).get("mode") === "user" ? "user" : "institution");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({ institutionId: "", username: "", password: "" });

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((previous) => ({ ...previous, [name]: value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (loading) return;
        setError("");
        setLoading(true);
        try {
            const data = mode === "admin"
                ? await api("aa", "/aa/auth/login", { method: "POST", body: { username: formData.institutionId.trim(), password: formData.password } })
                : mode === "user"
                    ? await api("aa", "/aa/auth/login", { method: "POST", body: { username: formData.username.trim(), password: formData.password } })
                    : await api("bank", "/auth/login", { method: "POST", body: { institutionId: formData.institutionId.trim(), username: formData.username.trim(), password: formData.password } });
            if (mode === "admin" && data.role !== "ADMIN") throw new Error("This account is not an administrator.");
            if (mode === "user" && data.role !== "USER") throw new Error("This account is not an AA user account.");
            if (mode === "institution" && !["FIP","FIU"].includes(data?.role)) throw new Error("An institution account is required.");
            if (!data?.accessToken || !data.role) throw new Error("Sign-in did not return a valid session. Check the service and retry.");
            setSession({ accessToken: data.accessToken, role: data.role, userId: data.userId, username: data.username, name: data.name, institutionId: data.institutionId || null });
            navigate(homeFor(data.role), { replace: true });
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="auth-screen auth-login">
            <section className="auth-login-card" aria-label="ConsentChain sign in">
                <AuthBrand />

                <section className="auth-login-form-side">
                    <div className="auth-login-form-wrap">
                        <div className="auth-mobile-brand"><ConsentChainLogo size="compact" /></div>
                        <p className="auth-context"><FiShield aria-hidden="true" /> Academic sandbox</p>
                        <h2 className="auth-form-title">Welcome back</h2>
                        <p className="auth-intro">Sign in to your ConsentChain account.</p>

                        <div className="auth-role-tabs" role="group" aria-label="Choose account type">
                            {[["institution", "FIP / FIU"], ["user", "Customer"], ["admin", "Admin"]].map(([key, label]) => (
                                <button key={key} type="button" disabled={loading} aria-pressed={mode === key} onClick={() => { if (key === mode) return; setMode(key); setError(""); setShowPassword(false); setFormData({ institutionId: "", username: "", password: "" }); }}>
                                    {key === "institution" ? <FiBriefcase aria-hidden="true" /> : key === "admin" ? <FiShield aria-hidden="true" /> : <FiUser aria-hidden="true" />}{label}
                                </button>
                            ))}
                        </div>

                        <form className="auth-login-form" onSubmit={handleSubmit}>
                            {mode !== "user" && <label className="auth-field" htmlFor="institutionId">
                                <span>{mode === "admin" ? "Admin username" : "Institution ID"}</span>
                                <div className="auth-input-wrap"><FiUser aria-hidden="true" /><input type="text" id="institutionId" name="institutionId" value={formData.institutionId} onChange={handleChange} placeholder={mode === "admin" ? "Enter admin username" : "Enter institution ID"} autoComplete={mode === "admin" ? "username" : "organization"} required /></div>
                            </label>}

                            {mode !== "admin" && <label className="auth-field" htmlFor="username">
                                <span>Username</span>
                                <div className="auth-input-wrap"><FiUser aria-hidden="true" /><input type="text" id="username" name="username" value={formData.username} onChange={handleChange} placeholder={mode === "user" ? "Enter your AA username" : "Enter institution username"} autoComplete="username" required /></div>
                            </label>}

                            <label className="auth-field" htmlFor="password">
                                <span>Password</span>
                                <div className="auth-input-wrap"><FiLock aria-hidden="true" /><input type={showPassword ? "text" : "password"} id="password" name="password" value={formData.password} onChange={handleChange} placeholder="Enter your password" autoComplete="current-password" required /><button className="auth-password-toggle" type="button" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <FiEyeOff aria-hidden="true" /> : <FiEye aria-hidden="true" />}</button></div>
                            </label>

                            {error && <p role="alert" className="auth-error">{error}</p>}
                            <p className="auth-guidance">Use demo details only. Never enter real financial information.</p>
                            <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Signing in…" : "Sign in"}{!loading && <FiArrowRight aria-hidden="true" />}</button>
                        </form>

                        {mode !== "admin" && <p className="auth-signup-prompt">New customer? <Link to="/signup">Create an account</Link></p>}
                    </div>
                </section>
            </section>
        </main>
    );
};

export default Login;
