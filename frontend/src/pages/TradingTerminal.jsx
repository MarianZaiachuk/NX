import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Activity, CheckCircle2, Clock, TrendingDown, TrendingUp } from "lucide-react";
import Layout from "../components/Layout";
import PriceChart from "../components/PriceChart";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { delegateTrade, fetchTradeStatus, placeSpotOrder } from "../lib/api";
import { asMoney, formatDuration } from "../lib/format";
import { buildOrderBook, TIMEFRAMES } from "../lib/markets";

export default function TradingTerminal() {
  const { user, holdings, spotOrders, tradeHistory, markets, tickerSource, fetchUser } = useAuth();
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSymbol = searchParams.get("symbol")?.toUpperCase();
  const initialMode = searchParams.get("tab") === "strategy" ? "strategy" : "spot";

  const [symbol, setSymbol] = useState(
    markets.some((m) => m.symbol === initialSymbol) ? initialSymbol : "BTCUSDT"
  );
  const [timeframe, setTimeframe] = useState("1m");
  const [mode, setMode] = useState(initialMode);
  const [side, setSide] = useState("BUY");
  const [orderInput, setOrderInput] = useState("250");
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderNotice, setOrderNotice] = useState("");
  const [ledgerTab, setLedgerTab] = useState("holdings");

  // Strategy countdown state
  const [activeTrade, setActiveTrade] = useState(user?.active_trade || null);
  const [timeLeftMs, setTimeLeftMs] = useState(0);
  const [strategyBusy, setStrategyBusy] = useState(false);
  const [strategyError, setStrategyError] = useState("");

  useEffect(() => {
    setActiveTrade(user?.active_trade || null);
  }, [user?.active_trade]);

  useEffect(() => {
    const paramSym = searchParams.get("symbol")?.toUpperCase();
    if (paramSym && markets.some((m) => m.symbol === paramSym) && paramSym !== symbol) {
      setSymbol(paramSym);
    }
  }, [searchParams, markets, symbol]);

  useEffect(() => {
    if (!activeTrade || activeTrade.status !== "IN_PROGRESS") {
      setTimeLeftMs(0);
      return undefined;
    }

    const tick = async () => {
      const remaining = new Date(activeTrade.unlock_time).getTime() - Date.now();
      if (remaining <= 0) {
        setTimeLeftMs(0);
        try {
          const res = await fetchTradeStatus(activeTrade.trade_id);
          if (res?.trade?.status === "COMPLETED") {
            setActiveTrade(null);
            await fetchUser();
          }
        } catch {
          // retry next tick
        }
      } else {
        setTimeLeftMs(remaining);
      }
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeTrade, fetchUser]);

  const activeMarket = useMemo(
    () => markets.find((m) => m.symbol === symbol) || markets[0],
    [markets, symbol]
  );

  const orderBook = useMemo(() => buildOrderBook(activeMarket.price), [activeMarket.price]);

  const currentHolding = useMemo(
    () => holdings.find((h) => h.asset === activeMarket.base),
    [holdings, activeMarket.base]
  );

  const spotCash = Number(user?.spot_balance || 0);
  const vaultCash = Number(user?.balance || 0);
  const heldQty = Number(currentHolding?.quantity || 0);

  const handleSelectSymbol = (nextSymbol) => {
    setSymbol(nextSymbol);
    setOrderError("");
    setOrderNotice("");
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set("symbol", nextSymbol);
      return next;
    });
  };

  const applyPct = (pct) => {
    setOrderError("");
    if (side === "BUY") {
      const maxSpend = Math.max(0, (spotCash / 1.001) * pct);
      setOrderInput(maxSpend.toFixed(2));
    } else {
      const sellQty = heldQty * pct;
      setOrderInput(sellQty > 0 ? sellQty.toFixed(6) : "0");
    }
  };

  const numericInput = parseFloat(orderInput) || 0;
  const estNotional = side === "BUY" ? numericInput : numericInput * activeMarket.price;
  const estFee = estNotional * 0.001;
  const estQty = activeMarket.price > 0 ? numericInput / activeMarket.price : 0;

  const handleSpotSubmit = async (e) => {
    e.preventDefault();
    setOrderError("");
    setOrderNotice("");
    if (numericInput <= 0) {
      setOrderError("Enter a positive order size.");
      return;
    }

    setOrderBusy(true);
    try {
      const payload =
        side === "BUY"
          ? { symbol: activeMarket.symbol, side: "BUY", amount_usdt: numericInput, price: activeMarket.price }
          : { symbol: activeMarket.symbol, side: "SELL", quantity: numericInput, price: activeMarket.price };
      await placeSpotOrder(payload);
      await fetchUser();
      setOrderNotice(`${t.trade.orderSuccess} (${side} ${activeMarket.base})`);
      setTimeout(() => setOrderNotice(""), 3000);
    } catch (err) {
      setOrderError(err.message);
    } finally {
      setOrderBusy(false);
    }
  };

  const handleLaunchStrategy = async () => {
    setStrategyBusy(true);
    setStrategyError("");
    try {
      const res = await delegateTrade();
      setActiveTrade(res.trade);
      await fetchUser();
    } catch (err) {
      setStrategyError(err.message);
    } finally {
      setStrategyBusy(false);
    }
  };

  const nextStake = Math.max(0, vaultCash * 0.02);
  const nextProfit = nextStake * 0.5;
  const positive24h = activeMarket.change24h >= 0;

  return (
    <Layout>
      <div className="space-y-5">
        {/* Top Ticker Bar + Pair Selector */}
        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-4 sm:p-5 shadow-subtle space-y-4">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Trading Pairs">
            {markets.slice(0, 8).map((m) => (
              <button
                key={m.symbol}
                type="button"
                data-testid={`pair-pill-${m.base}`}
                onClick={() => handleSelectSymbol(m.symbol)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  m.symbol === activeMarket.symbol
                    ? "bg-nx-blue text-white"
                    : "bg-app-surface border border-app-border/10 text-app-muted hover:text-app-text"
                }`}
              >
                {m.base}/USDT
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div className="flex items-baseline gap-3">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-app-text">
                {activeMarket.base}/USDT
              </h1>
              <span className="text-xl sm:text-2xl font-mono font-semibold tabular-nums text-app-text">
                ${asMoney(activeMarket.price, activeMarket.price >= 100 ? 2 : 4)}
              </span>
              <span
                className={`inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums px-2 py-0.5 rounded-lg ${
                  positive24h ? "bg-nx-gain/10 text-nx-gain" : "bg-nx-loss/10 text-nx-loss"
                }`}
              >
                {positive24h ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {positive24h ? "+" : ""}
                {activeMarket.change24h.toFixed(2)}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-app-muted hidden sm:inline">
                {activeMarket.name}
              </span>
              <span
                className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${
                  tickerSource === "live"
                    ? "bg-nx-gain/10 text-nx-gain"
                    : "bg-app-surface border border-app-border/10 text-app-muted"
                }`}
              >
                {tickerSource === "live" ? t.home.liveFeed : t.home.offlineFeed}
              </span>
            </div>
          </div>
        </section>

        {/* Main Terminal Split */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Chart + Bottom Holdings / Ledger */}
          <div className="xl:col-span-8 space-y-5">
            <section className="bg-app-panel border border-app-border/10 rounded-3xl p-4 sm:p-5 shadow-subtle space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center bg-app-surface border border-app-border/10 rounded-xl p-1">
                  {TIMEFRAMES.map((tf) => (
                    <button
                      key={tf.id}
                      type="button"
                      data-testid={`tf-${tf.id}`}
                      onClick={() => setTimeframe(tf.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                        timeframe === tf.id
                          ? "bg-app-panel text-app-text shadow-subtle"
                          : "text-app-muted hover:text-app-text"
                      }`}
                    >
                      {tf.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono text-app-muted">
                  {activeMarket.symbol} · {timeframe}
                </span>
              </div>

              <PriceChart
                symbol={activeMarket.symbol}
                timeframe={timeframe}
                fallbackPrice={activeMarket.price}
                height={360}
              />
            </section>

            {/* Bottom Holdings / Orders / Strategy History Tabs */}
            <section className="bg-app-panel border border-app-border/10 rounded-3xl p-5 shadow-subtle space-y-4">
              <div className="flex flex-wrap items-center gap-2 border-b border-app-border/10 pb-3">
                {[
                  { id: "holdings", label: `${t.trade.holdingsTab} (${holdings.length})` },
                  { id: "orders", label: `${t.trade.ordersTab} (${spotOrders.length})` },
                  { id: "strategy", label: `${t.trade.strategyLogTab} (${tradeHistory.length})` },
                ].map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setLedgerTab(tabItem.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      ledgerTab === tabItem.id
                        ? "bg-nx-blue/10 text-nx-blue"
                        : "text-app-muted hover:text-app-text hover:bg-app-surface"
                    }`}
                  >
                    {tabItem.label}
                  </button>
                ))}
              </div>

              {ledgerTab === "holdings" && (
                <div className="overflow-x-auto">
                  {holdings.length === 0 ? (
                    <div className="py-8 text-center text-sm text-app-muted">{t.home.noHoldings}</div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-app-muted border-b border-app-border/10">
                          <th className="py-2 pr-3 font-medium">{t.trade.assetCol}</th>
                          <th className="py-2 px-3 text-right font-medium">{t.trade.qtyCol}</th>
                          <th className="py-2 px-3 text-right font-medium">{t.trade.avgEntryCol}</th>
                          <th className="py-2 px-3 text-right font-medium">{t.trade.markPriceCol}</th>
                          <th className="py-2 pl-3 text-right font-medium">{t.trade.pnlCol}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-app-border/10 font-mono tabular-nums">
                        {holdings.map((h) => {
                          const m = markets.find((x) => x.base === h.asset);
                          const qty = Number(h.quantity);
                          const entry = Number(h.avg_entry_price);
                          const mark = m ? m.price : entry;
                          const pnl = (mark - entry) * qty;
                          const pos = pnl >= 0;
                          return (
                            <tr
                              key={h.asset}
                              onClick={() => handleSelectSymbol(`${h.asset}USDT`)}
                              className="hover:bg-app-surface/60 cursor-pointer"
                            >
                              <td className="py-2.5 pr-3 font-sans font-semibold text-app-text">
                                {h.asset}
                              </td>
                              <td className="py-2.5 px-3 text-right text-app-text">{qty.toFixed(6)}</td>
                              <td className="py-2.5 px-3 text-right text-app-muted">
                                ${asMoney(entry, entry >= 100 ? 2 : 4)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-app-text">
                                ${asMoney(mark, mark >= 100 ? 2 : 4)}
                              </td>
                              <td
                                className={`py-2.5 pl-3 text-right font-semibold ${
                                  pos ? "text-nx-gain" : "text-nx-loss"
                                }`}
                              >
                                {pos ? "+" : ""}${asMoney(pnl)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {ledgerTab === "orders" && (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {spotOrders.length === 0 ? (
                    <div className="py-8 text-center text-sm text-app-muted">{t.trade.noOrders}</div>
                  ) : (
                    spotOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-app-surface border border-app-border/10 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-md font-semibold ${
                              ord.side === "BUY"
                                ? "bg-nx-gain/10 text-nx-gain"
                                : "bg-nx-loss/10 text-nx-loss"
                            }`}
                          >
                            {ord.side}
                          </span>
                          <div>
                            <div className="font-semibold text-app-text">{ord.symbol}</div>
                            <div className="text-app-muted font-mono tabular-nums">
                              {Number(ord.quantity).toFixed(6)} @ ${asMoney(ord.price, 2)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="font-semibold text-app-text">${asMoney(ord.notional_usdt)}</div>
                          <div className="text-[11px] text-app-muted">Fee ${asMoney(ord.fee_usdt, 2)}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {ledgerTab === "strategy" && (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {tradeHistory.length === 0 ? (
                    <div className="py-8 text-center text-sm text-app-muted">{t.trade.noStrategyRuns}</div>
                  ) : (
                    tradeHistory.map((tr) => (
                      <div
                        key={tr.trade_id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-app-surface border border-app-border/10 text-xs"
                      >
                        <div>
                          <div className="font-semibold text-app-text">
                            {tr.status === "COMPLETED" ? "Settled Run" : "Active Run"}
                          </div>
                          <div className="text-app-muted font-mono tabular-nums">
                            Stake ${asMoney(tr.stake_amount)}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="font-semibold text-nx-gain">
                            +${asMoney(tr.profit_amount)}
                          </div>
                          <div className="text-[11px] text-app-muted">{tr.status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Spot / Auto Strategy Panel + Order Book */}
          <div className="xl:col-span-4 space-y-5">
            <section className="bg-app-panel border border-app-border/10 rounded-3xl p-5 shadow-subtle space-y-4">
              {/* Mode Switch: Spot vs Strategy */}
              <div className="grid grid-cols-2 bg-app-surface border border-app-border/10 rounded-2xl p-1">
                <button
                  type="button"
                  data-testid="mode-spot"
                  onClick={() => setMode("spot")}
                  className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                    mode === "spot"
                      ? "bg-app-panel text-app-text shadow-subtle"
                      : "text-app-muted hover:text-app-text"
                  }`}
                >
                  {t.trade.spotTab}
                </button>
                <button
                  type="button"
                  data-testid="mode-strategy"
                  onClick={() => setMode("strategy")}
                  className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                    mode === "strategy"
                      ? "bg-app-panel text-app-text shadow-subtle"
                      : "text-app-muted hover:text-app-text"
                  }`}
                >
                  {t.trade.strategyTab}
                </button>
              </div>

              {mode === "spot" ? (
                <form onSubmit={handleSpotSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="side-buy"
                      onClick={() => {
                        setSide("BUY");
                        setOrderInput("250");
                        setOrderError("");
                      }}
                      className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                        side === "BUY"
                          ? "bg-nx-gain text-white border-nx-gain"
                          : "bg-app-surface border-app-border/10 text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t.trade.buy} {activeMarket.base}
                    </button>
                    <button
                      type="button"
                      data-testid="side-sell"
                      onClick={() => {
                        setSide("SELL");
                        setOrderInput(heldQty > 0 ? (heldQty * 0.5).toFixed(6) : "0.01");
                        setOrderError("");
                      }}
                      className={`py-2.5 rounded-xl text-xs font-semibold border transition-colors ${
                        side === "SELL"
                          ? "bg-nx-loss text-white border-nx-loss"
                          : "bg-app-surface border-app-border/10 text-app-muted hover:text-app-text"
                      }`}
                    >
                      {t.trade.sell} {activeMarket.base}
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-app-muted mb-1.5">
                      <span>
                        {side === "BUY" ? t.trade.orderAmountUsdt : `${t.trade.sellQuantity} (${activeMarket.base})`}
                      </span>
                      <span className="font-mono tabular-nums">
                        {side === "BUY"
                          ? `${t.trade.availableSpot}: $${asMoney(spotCash)}`
                          : `${t.trade.availableAsset}: ${heldQty.toFixed(6)} ${activeMarket.base}`}
                      </span>
                    </div>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      data-testid="spot-amount-input"
                      value={orderInput}
                      onChange={(e) => setOrderInput(e.target.value)}
                      className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 font-mono text-sm tabular-nums text-app-text focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
                    />
                    <div className="grid grid-cols-4 gap-1.5 mt-2">
                      {[0.25, 0.5, 0.75, 1].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => applyPct(pct)}
                          className="py-1 rounded-lg bg-app-surface border border-app-border/10 text-[11px] font-medium text-app-muted hover:text-app-text"
                        >
                          {pct * 100}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-app-surface border border-app-border/10 rounded-2xl p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t.trade.estPrice}</span>
                      <span className="font-mono tabular-nums text-app-text">
                        ${asMoney(activeMarket.price, activeMarket.price >= 100 ? 2 : 4)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">
                        {side === "BUY" ? t.trade.estQty : t.trade.estProceeds}
                      </span>
                      <span className="font-mono tabular-nums text-app-text">
                        {side === "BUY"
                          ? `${estQty.toFixed(6)} ${activeMarket.base}`
                          : `$${asMoney(estNotional)} USDT`}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t.trade.estFee}</span>
                      <span className="font-mono tabular-nums text-app-muted">${asMoney(estFee, 2)}</span>
                    </div>
                  </div>

                  {orderError && (
                    <div className="text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
                      {orderError}
                    </div>
                  )}

                  {orderNotice && (
                    <div className="flex items-center gap-2 text-xs text-nx-gain bg-nx-gain/10 border border-nx-gain/20 rounded-xl p-2.5">
                      <CheckCircle2 size={14} />
                      <span>{orderNotice}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    data-testid="submit-spot-order"
                    disabled={orderBusy}
                    className={`w-full py-3 rounded-xl text-sm font-semibold text-white transition-opacity disabled:opacity-50 ${
                      side === "BUY" ? "bg-nx-gain hover:opacity-90" : "bg-nx-loss hover:opacity-90"
                    }`}
                  >
                    {orderBusy
                      ? "..."
                      : `${side === "BUY" ? t.trade.submitBuy : t.trade.submitSell} ${activeMarket.base}`}
                  </button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-app-text">{t.trade.strategyTitle}</h3>
                    <p className="text-xs text-app-muted leading-relaxed">{t.trade.strategyDesc}</p>
                  </div>

                  <div className="bg-app-surface border border-app-border/10 rounded-2xl p-3.5 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t.trade.vaultBalance}</span>
                      <span className="font-mono font-semibold tabular-nums text-app-text">
                        ${asMoney(vaultCash)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t.trade.nextStake}</span>
                      <span className="font-mono tabular-nums text-app-text">${asMoney(nextStake)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-app-muted">{t.trade.estReturn}</span>
                      <span className="font-mono font-semibold tabular-nums text-nx-gain">
                        +${asMoney(nextProfit)}
                      </span>
                    </div>
                  </div>

                  {strategyError && (
                    <div className="text-xs text-nx-loss bg-nx-loss/10 border border-nx-loss/20 rounded-xl p-2.5">
                      {strategyError}
                    </div>
                  )}

                  {activeTrade && activeTrade.status === "IN_PROGRESS" ? (
                    <div
                      data-testid="strategy-countdown"
                      className="p-4 rounded-2xl bg-nx-blue/10 border border-nx-blue/25 space-y-2 text-center"
                    >
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-nx-blue">
                        <Clock size={14} className="animate-spin" />
                        <span>{t.trade.runningTitle}</span>
                      </div>
                      <div className="text-2xl font-mono font-semibold tabular-nums text-app-text">
                        {formatDuration(timeLeftMs)}
                      </div>
                      <div className="text-[11px] text-app-muted">
                        {t.trade.countdownRemaining} · Stake ${asMoney(activeTrade.stake_amount)}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      data-testid="launch-strategy"
                      disabled={strategyBusy || vaultCash < 50}
                      onClick={handleLaunchStrategy}
                      className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-nx-blue text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
                    >
                      <Activity size={15} />
                      <span>{strategyBusy ? "..." : t.trade.runStrategy}</span>
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Compact Order Book */}
            <section className="bg-app-panel border border-app-border/10 rounded-3xl p-5 shadow-subtle space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-app-text">{t.trade.orderBook}</h2>
                <span className="text-[11px] font-mono text-app-muted tabular-nums">
                  {t.trade.spread}: {orderBook.spread}
                </span>
              </div>

              <div className="space-y-1 font-mono text-[11px] tabular-nums">
                {orderBook.asks.map((row, idx) => (
                  <div
                    key={`ask-${idx}`}
                    className="relative flex justify-between px-2 py-1 rounded overflow-hidden"
                  >
                    <div
                      className="absolute right-0 top-0 bottom-0 bg-nx-loss/10"
                      style={{ width: `${row.depthPct}%` }}
                    />
                    <span className="relative text-nx-loss">{asMoney(row.price, row.price >= 100 ? 2 : 4)}</span>
                    <span className="relative text-app-muted">{row.qty}</span>
                  </div>
                ))}

                <div className="py-1.5 px-2 text-center text-xs font-semibold text-app-text border-y border-app-border/10">
                  ${asMoney(activeMarket.price, activeMarket.price >= 100 ? 2 : 4)}
                </div>

                {orderBook.bids.map((row, idx) => (
                  <div
                    key={`bid-${idx}`}
                    className="relative flex justify-between px-2 py-1 rounded overflow-hidden"
                  >
                    <div
                      className="absolute right-0 top-0 bottom-0 bg-nx-gain/10"
                      style={{ width: `${row.depthPct}%` }}
                    />
                    <span className="relative text-nx-gain">{asMoney(row.price, row.price >= 100 ? 2 : 4)}</span>
                    <span className="relative text-app-muted">{row.qty}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </Layout>
  );
}
