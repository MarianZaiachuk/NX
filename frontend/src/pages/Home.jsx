import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Search,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import DepositModal from "../components/DepositModal";
import Layout from "../components/Layout";
import TransferModal from "../components/TransferModal";
import WithdrawModal from "../components/WithdrawModal";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { claimFaucet } from "../lib/api";
import { asMoney } from "../lib/format";

export default function Home() {
  const { user, holdings, markets, tickerSource, fetchUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [faucetBusy, setFaucetBusy] = useState(false);
  const [faucetMsg, setFaucetMsg] = useState("");
  const [isTransferOpen, setIsTransferOpen] = useState(false);
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);

  const priceByAsset = useMemo(() => {
    const map = {};
    for (const m of markets) {
      map[m.base] = m;
    }
    return map;
  }, [markets]);

  const holdingsMetrics = useMemo(() => {
    let totalValue = 0;
    const enriched = holdings.map((h) => {
      const qty = Number(h.quantity || 0);
      const entry = Number(h.avg_entry_price || 0);
      const market = priceByAsset[h.asset];
      const mark = market ? market.price : entry;
      const value = qty * mark;
      const cost = qty * entry;
      const pnl = value - cost;
      const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
      totalValue += value;
      return { ...h, qty, entry, mark, value, pnl, pnlPct };
    });
    return { totalValue, items: enriched };
  }, [holdings, priceByAsset]);

  const spotCash = Number(user?.spot_balance || 0);
  const vaultCash = Number(user?.balance || 0);
  const todayProfit = Number(user?.today_profit || 0);
  const totalEquity = spotCash + vaultCash + holdingsMetrics.totalValue;

  const filteredMarkets = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return markets.slice(0, 6);
    return markets.filter(
      (m) =>
        m.symbol.toLowerCase().includes(q) ||
        m.base.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q)
    );
  }, [markets, query]);

  const handleQuickFaucet = async () => {
    setFaucetBusy(true);
    setFaucetMsg("");
    try {
      await claimFaucet();
      await fetchUser();
      setFaucetMsg("+$1,000.00 USDT");
      setTimeout(() => setFaucetMsg(""), 2500);
    } catch {
      // handled silently or via modal
    } finally {
      setFaucetBusy(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        {/* Hero Portfolio Header */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 sm:p-8 shadow-subtle">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2">
              <div className="text-xs font-medium uppercase tracking-wider text-app-muted">
                {t.home.eyebrow}
              </div>
              <div className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums text-app-text">
                ${asMoney(totalEquity)}
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-app-surface border border-app-border/10 text-app-text tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-nx-blue" />
                  {t.home.spotCash}: ${asMoney(spotCash)}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-app-surface border border-app-border/10 text-app-text tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-nx-gain" />
                  {t.home.strategyVault}: ${asMoney(vaultCash)}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-app-surface border border-app-border/10 text-app-text tabular-nums">
                  {t.home.holdingsValue}: ${asMoney(holdingsMetrics.totalValue)}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-app-border/10 tabular-nums font-medium ${
                    todayProfit >= 0 ? "bg-nx-gain/10 text-nx-gain" : "bg-nx-loss/10 text-nx-loss"
                  }`}
                >
                  {t.home.strategyProfitToday}: {todayProfit >= 0 ? "+" : ""}${asMoney(todayProfit)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate("/app/trade")}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-nx-blue text-white text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                <span>{t.actions.tradeNow}</span>
                <ArrowUpRight size={15} />
              </button>

              <button
                type="button"
                disabled={faucetBusy}
                onClick={handleQuickFaucet}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-sm font-medium text-app-text hover:bg-app-surfaceAlt transition-colors disabled:opacity-50"
              >
                <Sparkles size={15} className="text-nx-blue" />
                <span>{faucetMsg || t.actions.claimFaucet}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsTransferOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-sm font-medium text-app-text hover:bg-app-surfaceAlt transition-colors"
              >
                <ArrowLeftRight size={15} />
                <span>{t.actions.transfer}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsWithdrawOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-app-surface border border-app-border/10 text-sm font-medium text-app-text hover:bg-app-surfaceAlt transition-colors"
              >
                <Wallet size={15} />
                <span>{t.actions.withdraw}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Watchlist + Holdings Two-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Interactive Market Watchlist */}
          <section className="lg:col-span-7 bg-app-panel border border-app-border/10 rounded-3xl p-6 shadow-subtle space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold tracking-tight text-app-text">
                  {t.home.marketMovers}
                </h2>
                <span
                  className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                    tickerSource === "live"
                      ? "bg-nx-gain/10 text-nx-gain"
                      : "bg-app-surface border border-app-border/10 text-app-muted"
                  }`}
                >
                  {tickerSource === "live" ? t.home.liveFeed : t.home.offlineFeed}
                </span>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted pointer-events-none"
                />
                <input
                  type="text"
                  data-testid="overview-search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.home.searchPlaceholder}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl pl-9 pr-3 py-2 text-xs text-app-text placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                />
              </div>
            </div>

            <div className="divide-y divide-app-border/10">
              {filteredMarkets.length === 0 ? (
                <div className="py-10 text-center text-sm text-app-muted">{t.markets.noMatches}</div>
              ) : (
                filteredMarkets.map((item) => {
                  const positive = item.change24h >= 0;
                  return (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => navigate(`/app/trade?symbol=${item.symbol}`)}
                      className="w-full py-3.5 px-2 -mx-2 rounded-xl hover:bg-app-surface transition-colors flex items-center justify-between gap-4 text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-app-surface border border-app-border/10 flex items-center justify-center font-semibold text-xs text-app-text shrink-0">
                          {item.base}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-app-text truncate">
                            {item.base} <span className="text-app-muted font-normal">/ USDT</span>
                          </div>
                          <div className="text-xs text-app-muted truncate">{item.name}</div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-mono font-semibold tabular-nums text-app-text">
                          ${asMoney(item.price, item.price >= 100 ? 2 : 4)}
                        </div>
                        <div
                          className={`inline-flex items-center gap-0.5 text-xs font-medium tabular-nums ${
                            positive ? "text-nx-gain" : "text-nx-loss"
                          }`}
                        >
                          {positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          <span>
                            {positive ? "+" : ""}
                            {item.change24h.toFixed(2)}%
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Right: Open Holdings & Strategy Snapshot */}
          <section className="lg:col-span-5 bg-app-panel border border-app-border/10 rounded-3xl p-6 shadow-subtle flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-app-text">
                  {t.home.topHoldings}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate("/app/trade")}
                  className="text-xs font-medium text-nx-blue hover:underline"
                >
                  {t.home.viewAll}
                </button>
              </div>

              {holdingsMetrics.items.length === 0 ? (
                <div className="py-10 text-center text-sm text-app-muted bg-app-surface border border-app-border/10 rounded-2xl px-4">
                  {t.home.noHoldings}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {holdingsMetrics.items.map((h) => {
                    const gain = h.pnl >= 0;
                    return (
                      <button
                        key={h.asset}
                        type="button"
                        onClick={() => navigate(`/app/trade?symbol=${h.asset}USDT`)}
                        className="w-full p-3.5 rounded-2xl bg-app-surface border border-app-border/10 hover:bg-app-surfaceAlt transition-colors flex items-center justify-between gap-3 text-left"
                      >
                        <div>
                          <div className="text-sm font-semibold text-app-text">{h.asset}</div>
                          <div className="text-xs font-mono tabular-nums text-app-muted">
                            {h.qty.toFixed(4)} @ ${asMoney(h.entry, h.entry >= 100 ? 2 : 4)}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-mono font-semibold tabular-nums text-app-text">
                            ${asMoney(h.value)}
                          </div>
                          <div
                            className={`text-xs font-mono tabular-nums ${
                              gain ? "text-nx-gain" : "text-nx-loss"
                            }`}
                          >
                            {gain ? "+" : ""}
                            {h.pnlPct.toFixed(2)}%
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-app-surface border border-app-border/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-app-muted">{t.home.strategyVault}</div>
                <div className="text-lg font-semibold font-mono tabular-nums text-app-text">
                  ${asMoney(vaultCash)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate("/app/trade?tab=strategy")}
                className="px-3.5 py-2 rounded-xl bg-app-panel border border-app-border/10 text-xs font-semibold text-nx-blue hover:bg-app-border/5 transition-colors"
              >
                {t.trade.strategyTab}
              </button>
            </div>
          </section>
        </div>
      </div>

      <TransferModal isOpen={isTransferOpen} onClose={() => setIsTransferOpen(false)} />
      <DepositModal isOpen={isDepositOpen} onClose={() => setIsDepositOpen(false)} />
      <WithdrawModal isOpen={isWithdrawOpen} onClose={() => setIsWithdrawOpen(false)} />
    </Layout>
  );
}
