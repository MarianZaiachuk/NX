import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Globe, Moon, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { IS_DEMO_MODE } from "../lib/demoBackend";

export default function Login() {
  const { login, token } = useAuth();
  const { lang, toggleLang, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [email, setEmail] = useState(IS_DEMO_MODE ? "demo@nx-sim.local" : "");
  const [password, setPassword] = useState(IS_DEMO_MODE ? "DemoPass123" : "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (token) {
    return <Navigate to="/app" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(email, password);
      navigate("/app");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDemoEnter = async () => {
    setError("");
    setBusy(true);
    try {
      await login("demo@nx-sim.local", "DemoPass123");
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
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-center mx-auto font-bold text-base tracking-tight">
            NX
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-app-text">{t.brandName}</h1>
          <p className="text-xs text-app-muted">{t.brandTagline}</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-nx-loss/10 border border-nx-loss/20 text-nx-loss text-xs text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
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
          <div>
            <label className="block text-xs font-medium text-app-muted mb-1.5">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
          >
            {t.actions.signIn}
          </button>

          {IS_DEMO_MODE && (
            <button
              type="button"
              onClick={handleDemoEnter}
              disabled={busy}
              className="w-full bg-app-surface border border-app-border/10 text-app-text font-semibold py-3 rounded-xl text-sm hover:bg-app-surfaceAlt transition-colors"
            >
              {t.actions.enterDemo}
            </button>
          )}
        </form>

        <div className="text-center text-xs text-app-muted">
          No account yet?{" "}
          <Link to="/register" className="text-nx-blue font-semibold hover:underline">
            Register
          </Link>
        </div>
      </div>
    </div>
  );
}
