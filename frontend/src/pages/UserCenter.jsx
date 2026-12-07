import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Check,
  Copy,
  KeyRound,
  LogOut,
  Phone,
  RotateCcw,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { bindPhone, changeFundPassword, changePassword } from "../lib/api";
import { IS_DEMO_MODE, resetDemoState } from "../lib/demoBackend";

export default function UserCenter() {
  const { user, fetchUser, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [copiedUid, setCopiedUid] = useState(false);
  const [modalType, setModalType] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [phone, setPhone] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [oldFundPassword, setOldFundPassword] = useState("");
  const [newFundPassword, setNewFundPassword] = useState("");

  const closeModal = () => {
    setModalType(null);
    setError("");
    setSuccess("");
    setPhone("");
    setOldPassword("");
    setNewPassword("");
    setOldFundPassword("");
    setNewFundPassword("");
  };

  const kycBadge = () => {
    const s = user?.status;
    if (s === "Verified") return { text: t.account.kycVerified, cls: "bg-nx-gain/10 text-nx-gain" };
    if (s === "Pending") return { text: t.account.kycPending, cls: "bg-nx-warning/10 text-nx-warning" };
    if (s === "Rejected") return { text: t.account.kycRejected, cls: "bg-nx-loss/10 text-nx-loss" };
    return { text: t.account.kycUnverified, cls: "bg-app-surface text-app-muted" };
  };

  const handleCopyUid = () => {
    if (!user?.uid) return;
    navigator.clipboard.writeText(String(user.uid));
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 1800);
  };

  const handlePhoneSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await bindPhone(phone);
      await fetchUser();
      setSuccess("Phone saved.");
      setTimeout(closeModal, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await changePassword(oldPassword, newPassword);
      setSuccess("Password updated.");
      setTimeout(closeModal, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleFundPasswordSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await changeFundPassword(oldFundPassword, newFundPassword);
      setSuccess("Fund PIN updated.");
      setTimeout(closeModal, 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const badge = kycBadge();

  return (
    <Layout>
      <div className="space-y-6 max-w-4xl">
        <header>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-app-text">
            {t.account.title}
          </h1>
        </header>

        {/* Profile Overview */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-nx-blue/10 text-nx-blue flex items-center justify-center shrink-0">
              <UserIcon size={22} />
            </div>
            <div>
              <div className="text-lg font-semibold text-app-text">
                {user?.display_name || "Trader"}
              </div>
              <div className="text-xs text-app-muted">{user?.email}</div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-app-surface border border-app-border/10 text-xs font-mono tabular-nums text-app-text hover:bg-app-surfaceAlt"
                >
                  <span>
                    {t.account.uidLabel}: {user?.uid || "—"}
                  </span>
                  {copiedUid ? <Check size={12} className="text-nx-gain" /> : <Copy size={12} />}
                </button>
                <span className={`px-2.5 py-1 rounded-lg text-xs font-medium ${badge.cls}`}>
                  {badge.text}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("/app/kyc")}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surfaceAlt self-start sm:self-center"
          >
            <ShieldCheck size={15} className="text-nx-blue" />
            <span>{t.account.openKyc}</span>
          </button>
        </section>

        {/* Preferences */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 shadow-subtle space-y-4">
          <h2 className="text-sm font-semibold text-app-text">{t.account.profile}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-app-text">{t.account.language}</span>
              <div className="inline-flex bg-app-panel border border-app-border/10 rounded-xl p-1">
                {[
                  { id: "en", label: "EN" },
                  { id: "uk", label: "UA" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLang(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      lang === opt.id ? "bg-nx-blue text-white" : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-app-text">{t.account.appearance}</span>
              <div className="inline-flex bg-app-panel border border-app-border/10 rounded-xl p-1">
                {[
                  { id: "light", label: t.account.light },
                  { id: "dark", label: t.account.dark },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      theme === opt.id ? "bg-nx-blue text-white" : "text-app-muted hover:text-app-text"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Security Settings */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 shadow-subtle space-y-3">
          <h2 className="text-sm font-semibold text-app-text mb-2">{t.account.security}</h2>

          <button
            type="button"
            onClick={() => !user?.phone && setModalType("phone")}
            className="w-full p-4 rounded-2xl bg-app-surface border border-app-border/10 hover:bg-app-surfaceAlt transition-colors flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <Phone size={16} className="text-nx-blue" />
              <span className="text-sm font-medium text-app-text">{t.account.phone}</span>
            </div>
            <span className="text-xs font-mono text-app-muted">
              {user?.phone || t.account.notBound}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModalType("password")}
            className="w-full p-4 rounded-2xl bg-app-surface border border-app-border/10 hover:bg-app-surfaceAlt transition-colors flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <KeyRound size={16} className="text-nx-blue" />
              <span className="text-sm font-medium text-app-text">{t.account.changePassword}</span>
            </div>
            <span className="text-xs text-nx-blue font-semibold">Edit</span>
          </button>

          <button
            type="button"
            onClick={() => setModalType("fundPassword")}
            className="w-full p-4 rounded-2xl bg-app-surface border border-app-border/10 hover:bg-app-surfaceAlt transition-colors flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck size={16} className="text-nx-blue" />
              <span className="text-sm font-medium text-app-text">{t.account.changePin}</span>
            </div>
            <span className="text-xs text-nx-blue font-semibold">Edit</span>
          </button>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {IS_DEMO_MODE && (
            <button
              type="button"
              onClick={async () => {
                resetDemoState();
                await fetchUser();
                navigate("/app");
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-app-panel border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surface"
            >
              <RotateCcw size={14} />
              <span>{t.actions.resetDemo}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-nx-loss/10 border border-nx-loss/20 text-xs font-semibold text-nx-loss hover:bg-nx-loss hover:text-white transition-colors"
          >
            <LogOut size={14} />
            <span>{t.actions.signOut}</span>
          </button>
        </div>
      </div>

      {/* Security Edit Modal */}
      {modalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-app-panel border border-app-border/10 rounded-3xl w-full max-w-sm p-6 relative shadow-sheet">
            <button
              type="button"
              onClick={closeModal}
              className="absolute right-5 top-5 text-app-muted hover:text-app-text"
            >
              <X size={18} />
            </button>

            <h3 className="text-base font-semibold text-app-text mb-4">
              {modalType === "phone"
                ? t.account.phone
                : modalType === "password"
                ? t.account.changePassword
                : t.account.changePin}
            </h3>

            {error && (
              <div className="mb-3 text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
                {error}
              </div>
            )}
            {success && (
              <div className="mb-3 text-xs text-nx-gain bg-nx-gain/10 border border-nx-gain/20 rounded-xl p-2.5">
                {success}
              </div>
            )}

            {modalType === "phone" && (
              <form onSubmit={handlePhoneSubmit} className="space-y-4">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+380..."
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-nx-blue text-white font-semibold py-2.5 rounded-xl text-sm"
                >
                  {busy ? "..." : t.actions.save}
                </button>
              </form>
            )}

            {modalType === "password" && (
              <form onSubmit={handlePasswordSubmit} className="space-y-3">
                <input
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                  required
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (8+ chars, Uppercase + digit)"
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-nx-blue text-white font-semibold py-2.5 rounded-xl text-sm"
                >
                  {busy ? "..." : t.actions.save}
                </button>
              </form>
            )}

            {modalType === "fundPassword" && (
              <form onSubmit={handleFundPasswordSubmit} className="space-y-3">
                <input
                  type="password"
                  value={oldFundPassword}
                  onChange={(e) => setOldFundPassword(e.target.value)}
                  placeholder="Current 6-digit PIN"
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                  required
                />
                <input
                  type="password"
                  value={newFundPassword}
                  onChange={(e) => setNewFundPassword(e.target.value)}
                  placeholder="New 6-digit PIN"
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                  required
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-nx-blue text-white font-semibold py-2.5 rounded-xl text-sm"
                >
                  {busy ? "..." : t.actions.save}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
