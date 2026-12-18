import { useState } from "react";
import { Link } from "react-router-dom";
import { FiShield, FiEye, FiEyeOff, FiLock, FiMail, FiPhone, FiUser } from "react-icons/fi";
import { api } from "../api";
import AuthBrand from "./AuthBrand";
import ConsentChainLogo from "./ConsentChainLogo";
import "./AuthPages.css";

const initialForm = { name: "", email: "", mobile: "", panNumber: "", username: "", password: "", confirmPassword: "" };

export default function Signup() {
    const [formData, setFormData] = useState(initialForm);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setFormData((previous) => ({ ...previous, [name]: name === "panNumber" ? value.toUpperCase().replace(/\s/g, "") : value }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");
        if (formData.password !== formData.confirmPassword) {
            setError("The passwords do not match.");
            return;
        }
        setLoading(true);
        try {
            await api("aa", "/aa/auth/register", { method: "POST", body: {
                name: formData.name.trim(), email: formData.email.trim(), username: formData.username.trim(),
                password: formData.password, mobile: formData.mobile.trim(), panNumber: formData.panNumber.trim(),
            } });
            setSuccess("Your AA account is ready. Sign in to continue.");
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="auth-screen auth-login">
            <section className="auth-login-card auth-signup-card" aria-label="Create a ConsentChain account">
                <AuthBrand />
                <section className="auth-login-form-side">
                    <div className="auth-login-form-wrap auth-signup-form-wrap">
                        <div className="auth-mobile-brand"><ConsentChainLogo size="compact" /></div>
                        <p className="auth-context"><FiShield aria-hidden="true" /> Academic sandbox</p>
                        <h2 className="auth-form-title">Create a customer account</h2>
                        <p className="auth-guidance">Use fictional details for every field, including PAN and mobile number.</p>
                        <form className="auth-login-form auth-signup-form" onSubmit={handleSubmit}>
                            <div className="auth-signup-grid">
                                <AuthField label="Full name" name="name" value={formData.name} onChange={handleChange} placeholder="Enter your full name" autoComplete="name" icon={<FiUser />} required />
                                <AuthField label="Username" name="username" value={formData.username} onChange={handleChange} placeholder="Choose a username" autoComplete="username" icon={<FiUser />} required />
                                <AuthField label="Email address" name="email" type="email" value={formData.email} onChange={handleChange} placeholder="you@example.com" autoComplete="email" icon={<FiMail />} required />
                                <AuthField label="Mobile number" name="mobile" type="tel" value={formData.mobile} onChange={handleChange} placeholder="Enter mobile number" autoComplete="tel" icon={<FiPhone />} required />
                                <AuthField label="PAN" name="panNumber" value={formData.panNumber} onChange={handleChange} placeholder="ABCDE1234F" maxLength={10} icon={<FiUser />} required />
                                <span />
                                <AuthField label="Password" name="password" type={showPassword ? "text" : "password"} value={formData.password} onChange={handleChange} placeholder="Create a password" autoComplete="new-password" icon={<FiLock />} toggle={() => setShowPassword((value) => !value)} visible={showPassword} required />
                                <AuthField label="Confirm password" name="confirmPassword" type={showConfirmPassword ? "text" : "password"} value={formData.confirmPassword} onChange={handleChange} placeholder="Re-enter your password" autoComplete="new-password" icon={<FiLock />} toggle={() => setShowConfirmPassword((value) => !value)} visible={showConfirmPassword} required />
                            </div>
                            {error && <p role="alert" className="auth-error">{error}</p>}
                            {success && <p role="status" className="auth-success">{success} <Link to="/login?mode=user">Sign in</Link></p>}
                            <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Creating account…" : "Create account"}</button>
                        </form>
                        <p className="auth-signup-prompt">Already have an account? <Link to="/login?mode=user">Sign in</Link></p>
                    </div>
                </section>
            </section>
        </main>
    );
}

function AuthField({ label, name, type = "text", value, onChange, placeholder, icon, toggle, visible, ...props }) {
    return <label className="auth-field" htmlFor={`signup-${name}`}>
        <span>{label}</span>
        <div className="auth-input-wrap">
            {icon}
            <input id={`signup-${name}`} name={name} type={type} value={value} onChange={onChange} placeholder={placeholder} autoComplete={props.autoComplete} maxLength={props.maxLength} required={props.required} />
            {toggle && <button className="auth-password-toggle" type="button" onClick={toggle} aria-label={visible ? "Hide password" : "Show password"}>{visible ? <FiEyeOff /> : <FiEye />}</button>}
        </div>
    </label>;
}
