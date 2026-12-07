import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { request } from "../lib/api";
import { asMoney } from "../lib/format";

export default function WithdrawModal({ isOpen, onClose }) {
  const { user, fetchUser } = useAuth();
  const { t } = useLanguage();
  const [amount, setAmount] = useState("");
  const [walletAddress, setWalletAddress] = useState("");
  const [fundPassword, setFundPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const amtNum = parseFloat(amount) || 0;
  const feeRate = 0.005;
  const feeAmount = amtNum * feeRate;
  const receiveAmount = Math.max(0, amtNum - feeAmount);

  const handleClose = () => {
    setSuccess(false);
    setError("");
    setAmount("");
    setWalletAddress("");
    setFundPassword("");
    onClose();
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    setError("");
    if (amtNum < 10) {
      setError("Minimum withdrawal is 10 USDT");
      return;
    }
    if (!walletAddress.trim()) {
      setError("Destination address is required");
      return;
    }
    if (!fundPassword.trim()) {
      setError("Fund PIN is required");
      return;
    }

    setLoading(true);
    try {
      await request("/api/wallet/withdraw", {
        method: "POST",
        body: JSON.stringify({
          amount: amtNum,
          wallet_address: walletAddress.trim(),
          fund_password: fundPassword,
        }),
      });
      await fetchUser();
      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-app-panel border border-app-border/10 rounded-3xl w-full max-w-md p-6 relative shadow-sheet">
        <button
          type="button"
          onClick={handleClose}
          className="absolute right-5 top-5 text-app-muted hover:text-app-text p-1 rounded-full hover:bg-app-border/5"
        >
          <X size={18} />
        </button>

        <h2 className="text-lg font-semibold text-app-text mb-1.5">{t.modals.withdrawTitle}</h2>
        <p className="text-xs text-app-muted mb-5">{t.modals.withdrawFeeNote}</p>

        {success ? (
          <div className="text-center py-4 space-y-4">
            <CheckCircle2 size={44} className="mx-auto text-nx-gain" />
            <div className="text-sm font-medium text-app-text">
              Withdrawal request submitted for {asMoney(amtNum)} USDT.
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl text-sm"
            >
              {t.actions.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleWithdraw} className="space-y-4">
            {error && (
              <div className="text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
                {error}
              </div>
            )}

            <div>
              <div className="flex justify-between text-xs text-app-muted mb-1">
                <span>{t.modals.amount}</span>
                <span className="tabular-nums">
                  {t.trade.availableSpot}: {asMoney(user?.spot_balance)} USDT
                </span>
              </div>
              <input
                type="number"
                min="10"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="10.00"
                className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-app-muted mb-1">{t.modals.walletAddress}</label>
              <input
                type="text"
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                placeholder="TRC20 address..."
                className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm font-mono text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                required
              />
            </div>

            <div>
              <label className="block text-xs text-app-muted mb-1">{t.modals.fundPin}</label>
              <input
                type="password"
                value={fundPassword}
                onChange={(e) => setFundPassword(e.target.value)}
                placeholder="123456"
                className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm font-mono text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                required
              />
            </div>

            <div className="flex items-center justify-between text-xs bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5">
              <span className="text-app-muted">{t.modals.receiveEst}</span>
              <span className="font-mono font-semibold tabular-nums text-app-text">
                {asMoney(receiveAmount)} USDT
              </span>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity text-sm"
            >
              {loading ? "..." : t.modals.submitWithdraw}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
