import { useEffect, useRef, useState } from "react";
import { createChart, ColorType } from "lightweight-charts";
import { useTheme } from "../context/ThemeContext";
import { fetchCandles } from "../lib/markets";

export default function PriceChart({
  symbol = "BTCUSDT",
  timeframe = "1m",
  fallbackPrice = 96420,
  height = 380,
}) {
  const containerRef = useRef(null);
  const { theme } = useTheme();
  const [feedSource, setFeedSource] = useState("loading");

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const isDark = theme === "dark";
    const gainColor = isDark ? "#30d158" : "#16a34a";
    const lossColor = isDark ? "#ff453a" : "#dc2626";
    const textColor = isDark ? "#8e8e93" : "#6e6e73";
    const gridColor = isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(0, 0, 0, 0.06)";

    const chart = createChart(el, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor,
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", system-ui, sans-serif',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      width: el.clientWidth || 320,
      height,
      timeScale: {
        borderColor: gridColor,
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: gridColor,
      },
      crosshair: {
        vertLine: { color: isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)" },
        horzLine: { color: isDark ? "rgba(255,255,255,0.22)" : "rgba(0,0,0,0.18)" },
      },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: gainColor,
      downColor: lossColor,
      borderVisible: false,
      wickUpColor: gainColor,
      wickDownColor: lossColor,
    });

    let active = true;
    fetchCandles(symbol, timeframe, fallbackPrice).then(({ source, candles }) => {
      if (!active) return;
      candleSeries.setData(candles);
      chart.timeScale().fitContent();
      setFeedSource(source);
    });

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
        }
      }
    });
    observer.observe(el);

    return () => {
      active = false;
      observer.disconnect();
      chart.remove();
    };
  }, [symbol, timeframe, theme, fallbackPrice, height]);

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        data-testid="price-chart"
        data-symbol={symbol}
        data-timeframe={timeframe}
        data-feed={feedSource}
        className="w-full"
        style={{ height: `${height}px` }}
      />
    </div>
  );
}
