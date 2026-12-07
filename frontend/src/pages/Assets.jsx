import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, ArrowUpRight, History, Sparkles, Wallet } from "lucide-react";
import DepositModal from "../components/DepositModal";
import HistoryModal from "../components/HistoryModal";
import Layout from "../components/Layout";
import TransferModal from "../components/TransferModal";
import WithdrawModal from "../components/WithdrawModal";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { claimFaucet } from "../lib/api";
import { asMoney } from "../lib/format";

export default function Assets() {
  const { user, holdings, markets, fetchUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [faucetBusy, setFaucetBusy] = useState(false);
  const [faucetDone, setFaucetDone] = useState("");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const priceByAsset = useMemo(() => {
    const map = {};
    for (const m of markets) {
      map[m.base] = m;
    }
    return map;
  }, [markets]);

  const spotCash = Number(user?.spot_balance || 0);
  const vaultCash = Number(user?.balance || 0);

  const enrichedHoldings = useMemo(() => {
    return holdings.map((h) => {
      const qty = Number(h.quantity || 0);
      const entry = Number(h.avg_entry_price || 0);
      const mark = priceByAsset[h.asset]?.price || entry;
      const value = qty * mark;
      const cost = qty * entry;
      const pnl = value - cost;
      const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
      return { ...h, qty, entry, mark, value, pnl, pnlPct };
    });
  }, [holdings, priceByAsset]);

  const holdingsValue = enrichedHoldings.reduce((acc, h) => acc + h.value, 0);
  const totalEquity = spotCash + vaultCash + holdingsValue;

  const handleFaucet = async () => {
    setFaucetBusy(true);
    setFaucetDone("");
    try {
      await claimFaucet();
      await fetchUser();
      setFaucetDone("+$1,000.00 USDT");
      setTimeout(() => setFaucetDone(""), 2500);
    } catch {
      // handled silently
    } finally {
      setFaucetBusy(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-app-text">
              {t.portfolio.title}
            </h1>
            <p className="text-sm text-app-muted mt-1">{t.portfolio.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-app-panel border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surface transition-colors self-start sm:self-auto"
          >
            <History size={15} />
            <span>{t.portfolio.txHistory}</span>
          </button>
        </header>

        {/* Total Equity + Quick Wallet Actions */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 sm:p-7 shadow-subtle space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-app-muted">
                {t.home.totalEquity}
              </div>
              <div className="text-4xl font-semibold tracking-tight font-mono tabular-nums text-app-text mt-1">
                ${asMoney(totalEquity)}
              </div>
              <p className="text-xs text-app-muted mt-1.5">{t.portfolio.faucetNote}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={faucetBusy}
                onClick={handleFaucet}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-nx-blue text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <Sparkles size={15} />
                <span>{faucetDone || t.actions.claimFaucet}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsTransferOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surfaceAlt"
              >
                <ArrowLeftRight size={15} />
                <span>{t.actions.transfer}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsDepositOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surfaceAlt"
              >
                <Wallet size={15} />
                <span>{t.actions.deposit}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsWithdrawOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-xs font-semibold text-app-text hover:bg-app-surfaceAlt"
              >
                <span>{t.actions.withdraw}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-app-border/10">
            <div className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-app-muted">{t.portfolio.spotWallet}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-app-text mt-1">
                  ${asMoney(spotCash)} <span className="text-xs font-normal text-app-muted">USDT</span>
                </div>
                <div className="text-xs text-app-muted mt-1">{t.portfolio.spotWalletDesc}</div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/app/trade")}
                className="p-2.5 rounded-xl bg-app-panel border border-app-border/10 text-nx-blue hover:bg-app-border/5 shrink-0"
              >
                <ArrowUpRight size={16} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-app-muted">{t.portfolio.vaultWallet}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-app-text mt-1">
                  ${asMoney(vaultCash)} <span className="text-xs font-normal text-app-muted">USDT</span>
                </div>
                <div className="text-xs text-app-muted mt-1">{t.portfolio.vaultWalletDesc}</div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/app/trade?tab=strategy")}
                className="p-2.5 rounded-xl bg-app-panel border border-app-border/10 text-nx-blue hover:bg-app-border/5 shrink-0"
              >
                <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
        </section>

        {/* Asset Allocation Table */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl overflow-hidden shadow-subtle">
          <div className="px-6 py-4 border-b border-app-border/10 flex items-center justify-between">
            <h2 className="text-base font-semibold text-app-text">{t.portfolio.positionsTitle}</h2>
            <span className="text-xs font-mono tabular-nums text-app-muted">
              ${asMoney(holdingsValue + spotCash + vaultCash)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-app-border/10 text-[11px] font-medium uppercase tracking-wider text-app-muted bg-app-surface/60">
                  <th className="py-3 px-6">{t.trade.assetCol}</th>
                  <th className="py-3 px-4 text-right">{t.trade.qtyCol}</th>
                  <th className="py-3 px-4 text-right">{t.trade.avgEntryCol}</th>
                  <th className="py-3 px-4 text-right">{t.trade.markPriceCol}</th>
                  <th className="py-3 px-4 text-right">{t.trade.pnlCol}</th>
                  <th className="py-3 px-6 text-right">{t.markets.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border/10 text-sm">
                <tr className="hover:bg-app-surface/50">
                  <td className="py-4 px-6 font-semibold text-app-text">
                    USDT <span className="text-xs font-normal text-app-muted">(Spot + Vault)</span>
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-app-text">
                    {asMoney(spotCash + vaultCash)}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-app-muted">$1.00</td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-app-text">$1.00</td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-app-muted">$0.00</td>
                  <td className="py-4 px-6 text-right">
                    <button
                      type="button"
                      onClick={() => setIsTransferOpen(true)}
                      className="text-xs font-semibold text-nx-blue hover:underline"
                    >
                      {t.actions.transfer}
                    </button>
                  </td>
                </tr>

                {enrichedHoldings.map((h) => {
                  const pos = h.pnl >= 0;
                  return (
                    <tr key={h.asset} className="hover:bg-app-surface/50">
                      <td className="py-4 px-6 font-semibold text-app-text">{h.asset}</td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-app-text">
                        {h.qty.toFixed(6)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-app-muted">
                        ${asMoney(h.entry, h.entry >= 100 ? 2 : 4)}
                      </td>
                      <td className="py-4 px-4 text-right font-mono tabular-nums text-app-text">
                        ${asMoney(h.mark, h.mark >= 100 ? 2 : 4)}
                      </td>
                      <td
                        className={`py-4 px-4 text-right font-mono tabular-nums font-medium ${
                          pos ? "text-nx-gain" : "text-nx-loss"
                        }`}
                      >
                        {pos ? "+" : ""}${asMoney(h.pnl)} ({pos ? "+" : ""}
                        {h.pnlPct.toFixed(2)}%)
                      </td>
                      <td className="py-4 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/app/trade?symbol=${h.asset}USDT`)}
                          className="px-3 py-1 rounded-lg bg-nx-blue/10 text-nx-blue text-xs font-semibold hover:bg-nx-blue hover:text-white transition-colors"
                        >
                          {t.markets.tradeBtn}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <TransferModal isOpen={isTransferOpen} onClose={() => setIsTransferOpen(false)} />
      <DepositModal isOpen={isDepositOpen} onClose={() => setIsDepositOpen(false)} />
      <WithdrawModal isOpen={isWithdrawOpen} onClose={() => setIsWithdrawOpen(false)} />
      <HistoryModal isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />
    </Layout>
  );
}
