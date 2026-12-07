import { useEffect, useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { claimFaucet, request } from "../lib/api";

export default function DepositModal({ isOpen, onClose }) {
  const { fetchUser } = useAuth();
  const { t } = useLanguage();
  const [depositData, setDepositData] = useState(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    setError("");
    request("/api/wallet/deposit-info")
      .then((data) => {
        if (data?.address) {
          setDepositData(data);
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const address = depositData?.address || "TDemoAddress000000000000000000NXSIM";

  const handleCopy = () => {
    navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleFaucet = async () => {
    setFaucetLoading(true);
    setError("");
    try {
      await claimFaucet();
      await fetchUser();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setFaucetLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-app-panel border border-app-border/10 rounded-3xl w-full max-w-md p-6 relative shadow-sheet">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 text-app-muted hover:text-app-text p-1 rounded-full hover:bg-app-border/5"
        >
          <X size={18} />
        </button>

        <h2 className="text-lg font-semibold text-app-text mb-1.5">{t.modals.depositTitle}</h2>
        <p className="text-xs text-app-muted mb-5 leading-relaxed">{t.modals.depositDesc}</p>

        {error && (
          <div className="mb-4 text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
            {error}
          </div>
        )}

        <button
          type="button"
          disabled={faucetLoading}
          onClick={handleFaucet}
          className="w-full flex items-center justify-center gap-2 bg-nx-blue text-white font-semibold py-3 rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity text-sm mb-5"
        >
          <Sparkles size={16} />
          <span>{faucetLoading ? "..." : t.actions.claimFaucet}</span>
        </button>

        <div className="bg-app-surface border border-app-border/10 rounded-2xl p-4">
          <div className="text-[11px] font-medium uppercase tracking-wider text-app-muted mb-2">
            USDT ({depositData?.network || "TRC20"})
          </div>
          {loading ? (
            <div className="h-10 rounded-xl bg-app-border/5 animate-pulse" />
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex-1 font-mono text-xs text-app-text bg-app-panel border border-app-border/10 rounded-xl px-3 py-2.5 truncate">
                {address}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-app-panel border border-app-border/10 text-xs font-medium text-app-text hover:bg-app-border/5"
              >
                {copied ? <Check size={14} className="text-nx-gain" /> : <Copy size={14} />}
                <span>{copied ? t.actions.copied : t.actions.copy}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
