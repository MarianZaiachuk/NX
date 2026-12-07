import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Globe, Moon, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

export default function Register() {
  const { register, sendCode, token } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fundPassword, setFundPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (token) {
    return <Navigate to="/app" replace />;
  }

  const handleSendCode = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await sendCode(email);
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    if (!/^(?=.*[A-Z])(?=.*\d)[A-Za-z\d@$!%*?&_]{8,}$/.test(password)) {
      setError("Password must be 8+ chars with 1 uppercase letter and 1 digit");
      return;
    }
    if (fundPassword.length < 6 || !/^\d+$/.test(fundPassword)) {
      setError("Fund PIN must be at least 6 digits");
      return;
    }

    setBusy(true);
    try {
      await register(displayName, email, password, fundPassword, code, null);
      navigate("/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-app-bg text-app-text flex flex-col justify-center items-center p-4 relative">
      <div className="absolute top-5 right-5 flex items-center gap-2">
        <button
          type="button"
          onClick={toggleLang}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-app-panel border border-app-border/10 text-xs font-medium text-app-text"
        >
          <Globe size={14} />
          <span>{lang === "en" ? "EN" : "UA"}</span>
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="p-2 rounded-xl bg-app-panel border border-app-border/10 text-app-text"
        >
          {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
        </button>
      </div>

      <div className="w-full max-w-md bg-app-panel border border-app-border/10 rounded-3xl p-8 shadow-card space-y-6">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-center mx-auto font-bold text-base tracking-tight">
            NX
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-app-text">Create Account</h1>
          <p className="text-xs text-app-muted">{t.brandTagline}</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-nx-loss/10 border border-nx-loss/20 text-nx-loss text-xs text-center">
            {error}
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleSendCode} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-app-muted mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="trader@example.com"
                className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                required
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {busy ? "..." : "Send Verification Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6-digit verification code"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
              required
            />
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Display name"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (8+ chars, Uppercase + digit)"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
              required
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm password"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
              required
            />
            <input
              type="password"
              value={fundPassword}
              onChange={(e) => setFundPassword(e.target.value)}
              placeholder="6-digit Fund PIN"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
              required
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {busy ? "..." : "Complete Registration"}
            </button>
          </form>
        )}

        <div className="text-center text-xs text-app-muted">
          Already registered?{" "}
          <Link to="/login" className="text-nx-blue font-semibold hover:underline">
            {t.actions.signIn}
          </Link>
        </div>
      </div>
    </div>
  );
}
