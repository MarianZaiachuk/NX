import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, TrendingDown, TrendingUp } from "lucide-react";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { asMoney } from "../lib/format";

export default function Markets() {
  const { markets, tickerSource } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  const visibleMarkets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return markets.filter((m) => {
      const matchesQuery =
        !q ||
        m.symbol.toLowerCase().includes(q) ||
        m.base.toLowerCase().includes(q) ||
        m.name.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (filter === "gainers") return m.change24h >= 0;
      if (filter === "losers") return m.change24h < 0;
      return true;
    });
  }, [markets, query, filter]);

  const formatVolume = (vol) => {
    if (vol >= 1e9) return `$${(vol / 1e9).toFixed(2)}B`;
    if (vol >= 1e6) return `$${(vol / 1e6).toFixed(1)}M`;
    return `$${asMoney(vol, 0)}`;
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-app-text">
                {t.markets.title}
              </h1>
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
            <p className="text-sm text-app-muted mt-1">{t.markets.subtitle}</p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="inline-flex bg-app-surface border border-app-border/10 rounded-xl p-1">
              {[
                { id: "all", label: t.markets.allPairs },
                { id: "gainers", label: t.markets.gainers },
                { id: "losers", label: t.markets.losers },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    filter === pill.id
                      ? "bg-app-panel text-app-text shadow-subtle"
                      : "text-app-muted hover:text-app-text"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="relative sm:w-60">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted pointer-events-none"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.home.searchPlaceholder}
                className="w-full bg-app-surface border border-app-border/10 rounded-xl pl-9 pr-3 py-2 text-xs text-app-text placeholder:text-app-muted focus:outline-none focus:ring-2 focus:ring-nx-blue/30"
              />
            </div>
          </div>
        </div>

        <section className="bg-app-panel border border-app-border/10 rounded-3xl overflow-hidden shadow-subtle">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-app-border/10 text-[11px] font-medium uppercase tracking-wider text-app-muted bg-app-surface/60">
                  <th className="py-3.5 px-5">{t.markets.pair}</th>
                  <th className="py-3.5 px-5 text-right">{t.markets.lastPrice}</th>
                  <th className="py-3.5 px-5 text-right">{t.markets.change24h}</th>
                  <th className="py-3.5 px-5 text-right hidden sm:table-cell">{t.markets.volume24h}</th>
                  <th className="py-3.5 px-5 text-right">{t.markets.action}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-app-border/10">
                {visibleMarkets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-sm text-app-muted">
                      {t.markets.noMatches}
                    </td>
                  </tr>
                ) : (
                  visibleMarkets.map((item) => {
                    const pos = item.change24h >= 0;
                    return (
                      <tr
                        key={item.symbol}
                        onClick={() => navigate(`/app/trade?symbol=${item.symbol}`)}
                        className="hover:bg-app-surface/70 transition-colors cursor-pointer"
                      >
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-app-surface border border-app-border/10 flex items-center justify-center text-xs font-semibold text-app-text">
                              {item.base}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-app-text">
                                {item.base} <span className="text-app-muted font-normal">/ USDT</span>
                              </div>
                              <div className="text-xs text-app-muted">{item.name}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-5 text-right font-mono text-sm font-semibold tabular-nums text-app-text">
                          ${asMoney(item.price, item.price >= 100 ? 2 : 4)}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-mono font-medium tabular-nums px-2 py-1 rounded-lg ${
                              pos ? "bg-nx-gain/10 text-nx-gain" : "bg-nx-loss/10 text-nx-loss"
                            }`}
                          >
                            {pos ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {pos ? "+" : ""}
                            {item.change24h.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right font-mono text-xs tabular-nums text-app-muted hidden sm:table-cell">
                          {formatVolume(item.volume24h)}
                        </td>
                        <td className="py-4 px-5 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/app/trade?symbol=${item.symbol}`);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-nx-blue/10 text-nx-blue text-xs font-semibold hover:bg-nx-blue hover:text-white transition-colors"
                          >
                            {t.markets.tradeBtn}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </Layout>
  );
}
