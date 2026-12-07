import { useEffect, useState } from "react";
import { ArrowDownUp, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { getUserState, transferWallet } from "../lib/api";
import { asMoney, numeric } from "../lib/format";

export default function TransferModal({ isOpen, onClose }) {
  const { fetchUser } = useAuth();
  const { t } = useLanguage();
  const [balance, setBalance] = useState(0);
  const [spotBalance, setSpotBalance] = useState(0);
  const [transferFrom, setTransferFrom] = useState("Spot");
  const [transferTo, setTransferTo] = useState("Funds");
  const [transferAmount, setTransferAmount] = useState("");
  const [transferError, setTransferError] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);

  useEffect(() => {
    if (isOpen) {
      getUserState()
        .then((data) => {
          setBalance(numeric(data.balance));
          setSpotBalance(numeric(data.spot_balance || 0));
        })
        .catch(() => {});
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const available = transferFrom === "Funds" ? balance : spotBalance;
  const labelFor = (key) => (key === "Spot" ? t.home.spotCash : t.home.strategyVault);

  const handleSwap = () => {
    setTransferFrom(transferTo);
    setTransferTo(transferFrom);
    setTransferAmount("");
    setTransferError("");
  };

  const handleTransfer = async () => {
    const amt = parseFloat(transferAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      setTransferError("Invalid transfer amount");
      return;
    }
    if (amt > available) {
      setTransferError("Insufficient balance in source wallet");
      return;
    }

    setIsTransferring(true);
    setTransferError("");
    try {
      await transferWallet(amt, transferFrom, transferTo);
      await fetchUser();
      setTransferAmount("");
      onClose();
    } catch (err) {
      setTransferError(err.message);
    } finally {
      setIsTransferring(false);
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

        <h2 className="text-lg font-semibold text-app-text mb-5">{t.modals.transferTitle}</h2>

        <div className="relative bg-app-surface border border-app-border/10 rounded-2xl p-4 mb-4 flex items-center justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="text-xs text-app-muted mb-1">{t.modals.fromWallet}</div>
            <div className="font-semibold text-sm text-app-text truncate">{labelFor(transferFrom)}</div>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            className="w-9 h-9 rounded-full bg-app-panel border border-app-border/10 flex items-center justify-center text-nx-blue hover:bg-app-border/5 shrink-0 shadow-subtle"
          >
            <ArrowDownUp size={15} />
          </button>

          <div className="flex-1 min-w-0 text-right">
            <div className="text-xs text-app-muted mb-1">{t.modals.toWallet}</div>
            <div className="font-semibold text-sm text-app-text truncate">{labelFor(transferTo)}</div>
          </div>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between text-xs text-app-muted mb-1.5">
            <span>{t.modals.amount}</span>
            <span className="tabular-nums">
              {t.trade.availableAsset}: {asMoney(available)} USDT
            </span>
          </div>
          <div className="relative">
            <input
              type="number"
              min="0"
              step="any"
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              placeholder="0.00"
              className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 pr-16 text-sm font-mono tabular-nums text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
            />
            <button
              type="button"
              onClick={() => setTransferAmount(String(available))}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-nx-blue hover:underline px-2 py-1"
            >
              {t.modals.max}
            </button>
          </div>
        </div>

        {transferError && (
          <div className="mb-4 text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
            {transferError}
          </div>
        )}

        <button
          type="button"
          disabled={isTransferring}
          onClick={handleTransfer}
          className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl hover:opacity-90 disabled:opacity-50 transition-opacity text-sm"
        >
          {isTransferring ? "..." : t.modals.confirmTransfer}
        </button>
      </div>
    </div>
  );
}
