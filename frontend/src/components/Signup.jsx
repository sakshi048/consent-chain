import { useState } from "react";
import {
    FaUniversity,
    FaUser,
    FaEnvelope,
    FaLock,
    FaEye,
    FaEyeSlash,
    FaInfoCircle,
} from "react-icons/fa";

import { useNavigate } from "react-router-dom";
import { signupStyles } from "../assets/dummyStyles";
import { api } from "../api";

const Signup = () => {
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        institutionId: "",
        username: "",
        role: "FIP",
        password: "",
        confirmPassword: "",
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
        if (formData.password !== formData.confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        setLoading(true);
        try {
            await api("bank", "/auth/register", {
                method: "POST",
                body: {
                    institutionId: formData.institutionId.trim(),
                    username: formData.username.trim(),
                    password: formData.password,
                    role: formData.role,
                },
            });
            navigate("/login", { replace: true });
        } catch (err) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={signupStyles.container}>
            <div className={signupStyles.card}>
                <div className={signupStyles.header}>
                    <div className={signupStyles.logoContainer}>
                        <FaUniversity className={signupStyles.logoIcon} />
                    </div>

                    <h1 className={signupStyles.title}>HDFC BANK</h1>

                    <p className={signupStyles.subtitle}>FIP Portal</p>

                    <p className={signupStyles.description}>
                        Create your Financial Information Provider account
                    </p>
                </div>

                <div className={signupStyles.formContainer}>
                    <form onSubmit={handleSubmit} className={signupStyles.form}>
                        <div className={signupStyles.formGroup}>
                            <label htmlFor="name" className={signupStyles.label}>
                                Full Name
                            </label>

                            <div className={signupStyles.inputWrapper}>
                                <FaUser className={signupStyles.inputIcon} />

                                <input
                                    type="text"
                                    id="name"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Enter your full name"
                                    className={signupStyles.input}
                                    autoComplete="name"
                                    required
                                />
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label htmlFor="email" className={signupStyles.label}>
                                Email Address
                            </label>

                            <div className={signupStyles.inputWrapper}>
                                <FaEnvelope className={signupStyles.inputIcon} />

                                <input
                                    type="email"
                                    id="email"
                                    name="email"
                                    value={formData.email}
                                    onChange={handleChange}
                                    placeholder="Enter your email"
                                    className={signupStyles.input}
                                    autoComplete="email"
                                    required
                                />
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label
                                htmlFor="institutionId"
                                className={signupStyles.label}
                            >
                                Institution ID
                            </label>

                            <div className={signupStyles.inputWrapper}>
                                <FaUniversity className={signupStyles.inputIcon} />

                                <input
                                    type="text"
                                    id="institutionId"
                                    name="institutionId"
                                    value={formData.institutionId}
                                    onChange={handleChange}
                                    placeholder="Enter institution ID"
                                    className={signupStyles.input}
                                    required
                                />
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label htmlFor="password" className={signupStyles.label}>
                                Password
                            </label>

                            <div className={signupStyles.inputWrapper}>
                                <FaLock className={signupStyles.inputIcon} />

                                <input
                                    type={showPassword ? "text" : "password"}
                                    id="password"
                                    name="password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    placeholder="Create a password"
                                    className={signupStyles.input}
                                    autoComplete="new-password"
                                    required
                                />

                                <button
                                    type="button"
                                    className={signupStyles.passwordToggle}
                                    onClick={() => setShowPassword(!showPassword)}
                                    aria-label={
                                        showPassword ? "Hide password" : "Show password"
                                    }
                                >
                                    {showPassword ? (
                                        <FaEyeSlash className={signupStyles.passwordIcon} />
                                    ) : (
                                        <FaEye className={signupStyles.passwordIcon} />
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label htmlFor="username" className={signupStyles.label}>Username</label>
                            <div className={signupStyles.inputWrapper}>
                                <FaUser className={signupStyles.inputIcon} />
                                <input type="text" id="username" name="username" value={formData.username}
                                    onChange={handleChange} placeholder="Choose a username"
                                    className={signupStyles.input} autoComplete="username" required />
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label htmlFor="role" className={signupStyles.label}>Account type</label>
                            <div className={signupStyles.inputWrapper}>
                                <FaUniversity className={signupStyles.inputIcon} />
                                <select id="role" name="role" value={formData.role}
                                    onChange={handleChange} className={signupStyles.input}>
                                    <option value="FIP">FIP (bank / data provider)</option>
                                    <option value="FIU">FIU (data user)</option>
                                </select>
                            </div>
                        </div>

                        <div className={signupStyles.formGroup}>
                            <label htmlFor="confirmPassword" className={signupStyles.label}>Confirm password</label>
                            <div className={signupStyles.inputWrapper}>
                                <FaLock className={signupStyles.inputIcon} />
                                <input type={showConfirmPassword ? "text" : "password"} id="confirmPassword"
                                    name="confirmPassword" value={formData.confirmPassword} onChange={handleChange}
                                    placeholder="Repeat the password" className={signupStyles.input}
                                    autoComplete="new-password" required />
                                <button type="button" className={signupStyles.passwordToggle}
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}>
                                    {showConfirmPassword ? <FaEyeSlash className={signupStyles.passwordIcon} /> : <FaEye className={signupStyles.passwordIcon} />}
                                </button>
                            </div>
                        </div>

                        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}

                        <button type="submit" disabled={loading} className={signupStyles.signupButton}>
                            {loading ? "Creating…" : "Create Account"}
                        </button>
                    </form>

                    <p className={signupStyles.loginText}>
                        Already have an account?{" "}
                        <button type="button" className={signupStyles.loginLink} onClick={() => navigate("/login")}>
                            Sign In
                        </button>
                    </p>

                    <div className={signupStyles.infoBox}>
                        <div className={signupStyles.infoIconContainer}>
                            <FaInfoCircle className={signupStyles.infoIcon} />
                        </div>

                        <div className={signupStyles.infoContent}>
                            <p className={signupStyles.infoText}>
                                Create an account to access the FIP portal.
                            </p>

                            <p className={signupStyles.infoTextSecondary}>
                                This account is for FIP portal access only.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Signup;