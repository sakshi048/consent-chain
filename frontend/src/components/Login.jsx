import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FaUniversity,
    FaEye,
    FaEyeSlash,
    FaInfoCircle,
    FaLock,
    FaUser,
} from "react-icons/fa";
import { loginStyles } from "../assets/dummyStyles.js";
import { api } from "../api";
import { setSession, homeFor } from "../session";

const Login = () => {
    const navigate = useNavigate();
    const [showPassword, setShowPassword] = useState(false);

    const [mode, setMode] = useState("institution"); // "institution" (FIP/FIU) | "admin"
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        institutionId: "",
        username: "",
        password: "",
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            const data = mode === "admin"
                ? await api("aa", "/aa/auth/login", {
                    method: "POST",
                    body: { username: formData.institutionId.trim(), password: formData.password },
                })
                : await api("bank", "/auth/login", {
                    method: "POST",
                    body: {
                        institutionId: formData.institutionId.trim(),
                        username: formData.username.trim(),
                        password: formData.password,
                    },
                });
            if (mode === "admin" && data.role !== "ADMIN") {
                throw new Error("This account is not an administrator.");
            }
            setSession({
                accessToken: data.accessToken,
                role: data.role,
                userId: data.userId,
                username: data.username,
                institutionId: data.institutionId || null,
            });
            navigate(homeFor(data.role), { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={loginStyles.container}>

            <div className={loginStyles.card}>

                {/* Header */}
                <div className={loginStyles.header}>

                    <div className={loginStyles.logoContainer}>
                        <FaUniversity className={loginStyles.logoIcon} />
                    </div>

                    <h1 className={loginStyles.title}>
                        HDFC BANK
                    </h1>

                    <p className={loginStyles.subtitle}>
                        FIP Portal
                    </p>

                    <p className="text-xs md:text-[13px] text-white/80 mt-1">
                        Financial Information Provider Portal
                    </p>

                </div>

                {/* Form */}
                <div className={loginStyles.formContainer}>

                    <form
                        onSubmit={handleSubmit}
                        className={loginStyles.form}
                    >

                        <div className="flex gap-2 mb-2" role="tablist">
                            {[["institution", "FIP / FIU"], ["admin", "Admin"]].map(([key, label]) => (
                                <button
                                    key={key}
                                    type="button"
                                    role="tab"
                                    aria-selected={mode === key}
                                    onClick={() => { setMode(key); setError(""); }}
                                    className={`flex-1 rounded-md border px-3 py-1.5 text-sm font-semibold ${mode === key ? "bg-blue-700 text-white border-blue-700" : "bg-white text-gray-600 border-gray-300"}`}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* Institution ID */}
                        <div className={loginStyles.formGroup}>

                            <label
                                htmlFor="institutionId"
                                className={loginStyles.label}
                            >
                                {mode === "admin" ? "Admin username" : "Institution ID"}
                            </label>

                            <div className={loginStyles.inputWrapper}>

                                <FaUser className={loginStyles.inputIcon} />

                                <input
                                    type="text"
                                    id="institutionId"
                                    name="institutionId"
                                    value={formData.institutionId}
                                    onChange={handleChange}
                                    placeholder={mode === "admin" ? "Enter admin username" : "Enter Institution ID"}
                                    required
                                    className={loginStyles.input}
                                    autoComplete="username"
                                />

                            </div>

                        </div>

                        {mode === "institution" && (
                            <div className={loginStyles.formGroup}>
                                <label htmlFor="username" className={loginStyles.label}>Username</label>
                                <div className={loginStyles.inputWrapper}>
                                    <FaUser className={loginStyles.inputIcon} />
                                    <input
                                        type="text"
                                        id="username"
                                        name="username"
                                        value={formData.username}
                                        onChange={handleChange}
                                        placeholder="Enter username"
                                        className={loginStyles.input}
                                        autoComplete="username"
                                        required
                                    />
                                </div>
                            </div>
                        )}

                        {/* Password */}
                        <div className={loginStyles.formGroup}>

                            <label
                                htmlFor="password"
                                className={loginStyles.label}
                            >
                                Password
                            </label>

                            <div className={loginStyles.inputWrapper}>

                                <FaLock className={loginStyles.inputIcon} />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="Enter Password"
                                    className={loginStyles.input}
                                    autoComplete="current-password"
                                    required
                                />

                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword(!showPassword)
                                    }
                                    className={loginStyles.passwordToggle}
                                    aria-label={
                                        showPassword
                                            ? "Hide password"
                                            : "Show password"
                                    }
                                >
                                    {showPassword ? (
                                        <FaEyeSlash className={loginStyles.passwordIcon} />
                                    ) : (
                                        <FaEye className={loginStyles.passwordIcon} />
                                    )}
                                </button>

                            </div>

                        </div>

                        {error && (
                            <p role="alert" className="text-sm text-red-600">{error}</p>
                        )}

                        {/* Login */}
                        <button
                            type="submit"
                            disabled={loading}
                            className={loginStyles.loginButton}
                        >
                            {loading ? "Signing in…" : "Login"}
                        </button>

                    </form>

                    {/* Forgot Password */}
                    <button
                        type="button"
                        className={loginStyles.forgotPassword}
                    >
                        Forgot Password?
                    </button>

                    {/* Information */}
                    <div className={loginStyles.infoBox}>

                        <div className={loginStyles.infoIconContainer}>
                            <FaInfoCircle className={loginStyles.infoIcon} />
                        </div>

                        <div className={loginStyles.infoContent}>

                            <p className={loginStyles.infoText}>
                                This is the FIP portal login.
                            </p>

                            <p className={loginStyles.infoTextSecondary}>
                                This is{" "}
                                <span className={loginStyles.infoStrong}>
                                    NOT
                                </span>{" "}
                                customer internet banking login.
                            </p>

                        </div>

                    </div>

                </div>

            </div>

        </div>
    );
};

export default Login;