import { useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpFromLine, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { getTransactionHistory } from "../lib/api";
import { asMoney } from "../lib/format";

export default function HistoryModal({ isOpen, onClose }) {
  const { lang, t } = useLanguage();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    getTransactionHistory()
      .then((data) => setHistory(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDate = (iso) =>
    new Date(iso).toLocaleString(lang === "uk" ? "uk-UA" : "en-US", {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-app-panel border border-app-border/10 rounded-3xl w-full max-w-md p-6 relative shadow-sheet flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-app-text">{t.modals.historyTitle}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-app-muted hover:text-app-text p-1 rounded-full hover:bg-app-border/5"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
          {loading ? (
            <div className="py-10 text-center text-sm text-app-muted">...</div>
          ) : history.length === 0 ? (
            <div className="py-10 text-center text-sm text-app-muted">{t.modals.emptyHistory}</div>
          ) : (
            history.map((tx) => {
              const isDep = tx.type === "deposit";
              return (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-app-surface border border-app-border/10"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center ${
                        isDep ? "bg-nx-gain/10 text-nx-gain" : "bg-nx-loss/10 text-nx-loss"
                      }`}
                    >
                      {isDep ? <ArrowDownToLine size={16} /> : <ArrowUpFromLine size={16} />}
                    </div>
                    <div>
                      <div className="text-sm font-medium text-app-text capitalize">{tx.type}</div>
                      <div className="text-xs text-app-muted">{formatDate(tx.created_at)}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        isDep ? "text-nx-gain" : "text-app-text"
                      }`}
                    >
                      {isDep ? "+" : "-"}
                      {asMoney(tx.amount)} USDT
                    </div>
                    <div className="text-[11px] text-app-muted">{tx.status}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
