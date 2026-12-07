export const MARKET_CATALOG = [
  { symbol: "BTCUSDT", base: "BTC", name: "Bitcoin", price: 96420.0, change24h: 2.34, volume24h: 1842000000 },
  { symbol: "ETHUSDT", base: "ETH", name: "Ethereum", price: 2845.5, change24h: 1.82, volume24h: 985000000 },
  { symbol: "SOLUSDT", base: "SOL", name: "Solana", price: 194.2, change24h: 4.15, volume24h: 512000000 },
  { symbol: "BNBUSDT", base: "BNB", name: "BNB", price: 642.1, change24h: 0.94, volume24h: 310000000 },
  { symbol: "XRPUSDT", base: "XRP", name: "XRP", price: 2.48, change24h: -1.12, volume24h: 294000000 },
  { symbol: "ADAUSDT", base: "ADA", name: "Cardano", price: 0.78, change24h: 3.08, volume24h: 142000000 },
  { symbol: "DOGEUSDT", base: "DOGE", name: "Dogecoin", price: 0.26, change24h: -0.65, volume24h: 215000000 },
  { symbol: "AVAXUSDT", base: "AVAX", name: "Avalanche", price: 26.4, change24h: 2.05, volume24h: 118000000 },
  { symbol: "LINKUSDT", base: "LINK", name: "Chainlink", price: 18.9, change24h: 1.44, volume24h: 96000000 },
  { symbol: "DOTUSDT", base: "DOT", name: "Polkadot", price: 4.95, change24h: -1.85, volume24h: 74000000 },
];

export const TIMEFRAMES = [
  { id: "1m", label: "1m", seconds: 60 },
  { id: "5m", label: "5m", seconds: 300 },
  { id: "15m", label: "15m", seconds: 900 },
  { id: "1h", label: "1h", seconds: 3600 },
  { id: "4h", label: "4h", seconds: 14400 },
];

function seedHash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateFallbackCandles(symbol, timeframe = "1m", count = 90, anchorPrice = null) {
  const catalogItem = MARKET_CATALOG.find((m) => m.symbol === symbol) || MARKET_CATALOG[0];
  const tfMeta = TIMEFRAMES.find((t) => t.id === timeframe) || TIMEFRAMES[0];
  const basePrice = anchorPrice || catalogItem.price;
  const stepSec = tfMeta.seconds;
  const nowSec = Math.floor(Date.now() / 1000);
  const alignedEnd = nowSec - (nowSec % stepSec);

  let state = seedHash(`${symbol}:${timeframe}`);
  const nextRand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const candles = [];
  let cursor = basePrice * 0.96;
  for (let i = count - 1; i >= 0; i -= 1) {
    const time = alignedEnd - i * stepSec;
    const drift = (basePrice - cursor) * 0.04;
    const wave = (nextRand() - 0.49) * basePrice * 0.012;
    const open = cursor;
    const close = i === 0 ? basePrice : Math.max(basePrice * 0.4, open + drift + wave);
    const wickHigh = Math.max(open, close) + nextRand() * basePrice * 0.005;
    const wickLow = Math.max(basePrice * 0.25, Math.min(open, close) - nextRand() * basePrice * 0.005);
    candles.push({
      time,
      open: Number(open.toFixed(open >= 100 ? 2 : 4)),
      high: Number(wickHigh.toFixed(wickHigh >= 100 ? 2 : 4)),
      low: Number(wickLow.toFixed(wickLow >= 100 ? 2 : 4)),
      close: Number(close.toFixed(close >= 100 ? 2 : 4)),
    });
    cursor = close;
  }
  return candles;
}

export async function fetchLiveTickers() {
  const symbolsParam = JSON.stringify(MARKET_CATALOG.map((m) => m.symbol));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbols=${encodeURIComponent(symbolsParam)}`,
      { signal: controller.signal }
    );
    if (!res.ok) throw new Error("Ticker request failed");
    const rows = await res.json();
    const bySymbol = new Map(rows.map((r) => [r.symbol, r]));
    return {
      source: "live",
      markets: MARKET_CATALOG.map((item) => {
        const live = bySymbol.get(item.symbol);
        if (!live) return item;
        return {
          ...item,
          price: Number(live.lastPrice) || item.price,
          change24h: Number(live.priceChangePercent) || item.change24h,
          volume24h: Number(live.quoteVolume) || item.volume24h,
        };
      }),
    };
  } catch {
    return { source: "offline", markets: MARKET_CATALOG };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCandles(symbol, timeframe = "1m", fallbackPrice = null) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${timeframe}&limit=100`,
      { signal: controller.signal }
    );
    if (!res.ok) throw new Error("Kline request failed");
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) throw new Error("Empty klines");
    return {
      source: "live",
      candles: data.map((k) => ({
        time: Math.floor(k[0] / 1000),
        open: parseFloat(k[1]),
        high: parseFloat(k[2]),
        low: parseFloat(k[3]),
        close: parseFloat(k[4]),
      })),
    };
  } catch {
    return {
      source: "offline",
      candles: generateFallbackCandles(symbol, timeframe, 90, fallbackPrice),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildOrderBook(price) {
  const p = Number(price) || 100;
  const decimals = p >= 100 ? 2 : p >= 1 ? 4 : 5;
  const step = p * 0.00045;
  const asks = [];
  const bids = [];
  for (let i = 5; i >= 1; i -= 1) {
    const askPrice = Number((p + step * i).toFixed(decimals));
    const askQty = Number(((0.18 + i * 0.14) * (p >= 1000 ? 1 : 40)).toFixed(3));
    asks.push({ price: askPrice, qty: askQty, depthPct: 20 + i * 14 });
  }
  for (let i = 1; i <= 5; i += 1) {
    const bidPrice = Number((p - step * i).toFixed(decimals));
    const bidQty = Number(((0.22 + i * 0.13) * (p >= 1000 ? 1 : 40)).toFixed(3));
    bids.push({ price: bidPrice, qty: bidQty, depthPct: 24 + i * 13 });
  }
  const spread = Number((asks[asks.length - 1].price - bids[0].price).toFixed(decimals));
  return { asks, bids, spread };
}
