import React, { useMemo, useState } from "react";
import type { AlmanacCoin } from "../lib/coingecko";
import { Sparkline } from "./Sparkline";

interface Props {
  coins: AlmanacCoin[];
}

type DuelMetric = "marketCapUsd" | "volume24hUsd";

function fmtUsdBig(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

export const HigherLowerGame: React.FC<Props> = ({ coins }) => {
  const playable = useMemo(
    () =>
      coins.filter(
        (c) =>
          !["USDT", "USDC", "USD1", "USDS", "FDUSD", "PYUSD"].includes(c.symbol) &&
          c.marketCapUsd > 1_000_000 &&
          c.volume24hUsd > 100_000,
      ),
    [coins],
  );

  const [metric, setMetric] = useState<DuelMetric>("marketCapUsd");
  const [roundIdx, setRoundIdx] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(() => {
    try {
      return Number(localStorage.getItem("almanac_best_streak") || 0);
    } catch {
      return 0;
    }
  });
  const [reveal, setReveal] = useState<{ guess: "higher" | "lower"; correct: boolean } | null>(null);

  // Deterministic pseudo-shuffled pair indices so every round is distinct and fair
  const pair = useMemo(() => {
    if (playable.length < 2) return null;
    const n = playable.length;
    const leftIdx = (roundIdx * 3) % n;
    let rightIdx = (leftIdx + 1 + ((roundIdx * 5 + 2) % (n - 1))) % n;
    if (rightIdx === leftIdx) rightIdx = (leftIdx + 1) % n;
    return { left: playable[leftIdx], right: playable[rightIdx] };
  }, [playable, roundIdx]);

  if (!pair) {
    return <div className="card">Loading live CoinGecko Solana tokens for Higher or Lower...</div>;
  }

  const leftVal = pair.left[metric];
  const rightVal = pair.right[metric];
  const metricLabel = metric === "marketCapUsd" ? "Market Cap" : "24h Trading Volume";

  const handleGuess = (guess: "higher" | "lower") => {
    if (reveal) return;
    const isHigher = rightVal >= leftVal;
    const correct = (guess === "higher" && isHigher) || (guess === "lower" && !isHigher);
    setReveal({ guess, correct });
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak > bestStreak) {
        setBestStreak(nextStreak);
        try {
          localStorage.setItem("almanac_best_streak", String(nextStreak));
        } catch {
          // ignore storage quota
        }
      }
    } else {
      setStreak(0);
    }
  };

  const nextRound = () => {
    setReveal(null);
    setRoundIdx((r) => r + 1);
  };

  const ratio = leftVal > 0 ? rightVal / leftVal : 1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div>
            <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
              Higher or Lower · Solana Long-Tail Edition
            </h2>
            <div style={{ fontSize: 13, color: "var(--ink-2)", marginTop: 3 }}>
              Test your intuition on live CoinGecko {metricLabel.toLowerCase()} across {playable.length} real Solana ecosystem tokens.
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <button
              className={`btn sm ${metric === "marketCapUsd" ? "primary" : ""}`}
              onClick={() => {
                setMetric("marketCapUsd");
                setReveal(null);
              }}
            >
              Market Cap Mode
            </button>
            <button
              className={`btn sm ${metric === "volume24hUsd" ? "primary" : ""}`}
              onClick={() => {
                setMetric("volume24hUsd");
                setReveal(null);
              }}
            >
              24h Volume Mode
            </button>
            <span className="badge emerald mono">Streak: {streak}</span>
            <span className="badge iris mono">Best: {bestStreak}</span>
          </div>
        </div>
      </div>

      {/* Head-to-Head Editorial Duel Cards */}
      <div className="duel-grid">
        {/* Left Benchmark Card (Known) */}
        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {pair.left.image && <img src={pair.left.image} alt={pair.left.symbol} className="token-avatar" style={{ width: 46, height: 46 }} />}
            <div>
              <div className="badge neutral" style={{ marginBottom: 4 }}>
                Benchmark Token
              </div>
              <h3 className="serif" style={{ fontSize: 30, margin: 0 }}>
                {pair.left.name} <span className="muted">({pair.left.symbol})</span>
              </h3>
            </div>
          </div>

          <div className="card-soft" style={{ textAlign: "center", padding: "18px 14px" }}>
            <div className="kpi-label">Live CoinGecko {metricLabel}</div>
            <div className="mono" style={{ fontSize: 38, fontWeight: 700, color: "var(--ink)" }}>
              {fmtUsdBig(leftVal)}
            </div>
            <div className={`mono ${pair.left.change24hPct >= 0 ? "pos" : "neg"}`} style={{ fontSize: 13, marginTop: 4 }}>
              Spot ${pair.left.priceUsd >= 1 ? pair.left.priceUsd.toFixed(2) : pair.left.priceUsd.toPrecision(4)} ·{" "}
              {pair.left.change24hPct >= 0 ? "+" : ""}
              {pair.left.change24hPct.toFixed(1)}% (24h)
            </div>
          </div>

          <Sparkline data={pair.left.sparkline7d} positive={pair.left.change7dPct >= 0} height={64} strokeWidth={2.2} />
        </div>

        <div className="vs-orb">vs</div>

        {/* Right Challenger Card (Guess!) */}
        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            {pair.right.image && <img src={pair.right.image} alt={pair.right.symbol} className="token-avatar" style={{ width: 46, height: 46 }} />}
            <div>
              <div className="badge iris" style={{ marginBottom: 4 }}>
                Challenger Token
              </div>
              <h3 className="serif" style={{ fontSize: 30, margin: 0 }}>
                {pair.right.name} <span className="muted">({pair.right.symbol})</span>
              </h3>
            </div>
          </div>

          {!reveal ? (
            <div className="card-soft" style={{ textAlign: "center", padding: "18px 14px", display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="kpi-label">
                Does {pair.right.symbol} have a Higher or Lower {metricLabel}?
              </div>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button className="btn emerald" style={{ minWidth: 132, padding: "11px 18px", fontSize: 14 }} onClick={() => handleGuess("higher")}>
                  Higher ↑
                </button>
                <button className="btn" style={{ minWidth: 132, padding: "11px 18px", fontSize: 14, borderColor: "var(--vermilion)", color: "var(--vermilion)" }} onClick={() => handleGuess("lower")}>
                  Lower ↓
                </button>
              </div>
              <div className="mono muted" style={{ fontSize: 12 }}>
                Hint: 7-day price trend shown below
              </div>
            </div>
          ) : (
            <div
              className="card-soft"
              style={{
                textAlign: "center",
                padding: "16px 14px",
                borderColor: reveal.correct ? "var(--emerald)" : "var(--vermilion)",
              }}
            >
              <span className={`badge ${reveal.correct ? "emerald" : "vermilion"}`} style={{ marginBottom: 6 }}>
                {reveal.correct ? "Spot-On Read! Streak +1" : "Plot Twist! Streak Reset"}
              </span>
              <div className="mono" style={{ fontSize: 36, fontWeight: 700 }}>
                {fmtUsdBig(rightVal)}
              </div>
              <div style={{ fontSize: 12.5, color: "var(--ink-2)", marginTop: 4 }}>
                {pair.right.symbol} sits at <strong className="mono">{ratio.toFixed(2)}×</strong> of {pair.left.symbol}&apos;s live{" "}
                {metricLabel.toLowerCase()}.
              </div>
              <button className="btn primary" style={{ marginTop: 12 }} onClick={nextRound}>
                Next Matchup →
              </button>
            </div>
          )}

          <Sparkline data={pair.right.sparkline7d} positive={pair.right.change7dPct >= 0} height={64} strokeWidth={2.2} />
        </div>
      </div>
    </div>
  );
};
