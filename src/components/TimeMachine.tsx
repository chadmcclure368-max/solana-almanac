import React, { useEffect, useMemo, useState } from "react";
import type { AlmanacCoin } from "../lib/coingecko";
import { fetchCoinHistory } from "../lib/coingecko";
import { simulateTimeMachine, type PricePoint } from "../lib/almanacMath";
import { downloadEditorialShareCard } from "../lib/shareCard";

interface Props {
  coins: AlmanacCoin[];
  selectedCoinId: string;
  onSelectCoin: (coinId: string) => void;
}

const FEATURED_IDS = [
  "solana",
  "jupiter-exchange-solana",
  "bonk",
  "dogwifcoin",
  "raydium",
  "pyth-network",
  "popcat",
  "render-token",
];

export const TimeMachine: React.FC<Props> = ({ coins, selectedCoinId, onSelectCoin }) => {
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [budgetUsd, setBudgetUsd] = useState<number>(250);
  const [history, setHistory] = useState<PricePoint[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const activeCoin = useMemo(
    () => coins.find((c) => c.id === selectedCoinId) || coins.find((c) => c.id === "solana") || coins[0] || null,
    [coins, selectedCoinId],
  );

  useEffect(() => {
    if (!activeCoin) return;
    let alive = true;
    setLoading(true);
    fetchCoinHistory(activeCoin.id, days, activeCoin.sparkline7d)
      .then((pts) => {
        if (alive) setHistory(pts);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activeCoin?.id, days]);

  const dcaSlices = days === 7 ? 7 : days === 30 ? 8 : 12;
  const sim = useMemo(() => simulateTimeMachine(history, budgetUsd, dcaSlices), [history, budgetUsd, dcaSlices]);

  const featuredCoins = useMemo(() => {
    const out: AlmanacCoin[] = [];
    for (const id of FEATURED_IDS) {
      const found = coins.find((c) => c.id === id);
      if (found) out.push(found);
    }
    if (out.length < 6) {
      for (const c of coins) {
        if (!out.some((x) => x.id === c.id) && !["USDT", "USDC", "USD1"].includes(c.symbol)) {
          out.push(c);
          if (out.length >= 8) break;
        }
      }
    }
    return out;
  }, [coins]);

  // Clean SVG Chart Geometry (zero text collisions — legend lives cleanly above SVG!)
  const W = 760;
  const H = 250;
  const padL = 62;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const pW = W - padL - padR;
  const pH = H - padT - padB;

  const curve = sim.curve;
  const allVals = curve.length ? curve.flatMap((c) => [c.lumpSumUsd, c.dcaUsd, budgetUsd]) : [budgetUsd * 0.8, budgetUsd * 1.2];
  const minV = Math.min(...allVals) * 0.96;
  const maxV = Math.max(...allVals) * 1.04;
  const span = Math.max(maxV - minV, 1);

  const toX = (i: number) => padL + (i / Math.max(1, curve.length - 1)) * pW;
  const toY = (v: number) => padT + pH - ((v - minV) / span) * pH;

  const lumpPath = curve.map((c, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(c.lumpSumUsd).toFixed(1)}`).join(" ");
  const dcaPath = curve.map((c, i) => `${i === 0 ? "M" : "L"}${toX(i).toFixed(1)},${toY(c.dcaUsd).toFixed(1)}`).join(" ");
  const baseY = toY(budgetUsd);

  const handleDownloadCard = () => {
    if (!activeCoin) return;
    downloadEditorialShareCard(
      {
        kicker: `Time Machine Receipt · ${days}-Day Horizon`,
        headline: `$${budgetUsd.toLocaleString()} in ${activeCoin.name} (${activeCoin.symbol})`,
        subline: `Lump Sum vs ${dcaSlices}-Step Dollar-Cost Averaging on live CoinGecko historical prices`,
        bigMetricLabel: sim.dcaBeatLumpSum ? "Best Strategy (DCA Value)" : "Lump Sum Value Today",
        bigMetricValue: `$${(sim.dcaBeatLumpSum ? sim.dcaEndUsd : sim.lumpSumEndUsd).toLocaleString()}`,
        bigMetricPositive: (sim.dcaBeatLumpSum ? sim.dcaReturnPct : sim.lumpSumReturnPct) >= 0,
        rows: [
          { label: "Lump Sum Return", value: `${sim.lumpSumReturnPct >= 0 ? "+" : ""}${sim.lumpSumReturnPct}% ($${sim.lumpSumEndUsd})` },
          { label: `${dcaSlices}-Step DCA Return`, value: `${sim.dcaReturnPct >= 0 ? "+" : ""}${sim.dcaReturnPct}% ($${sim.dcaEndUsd})` },
          { label: "Peak Value Reached", value: `$${sim.peakLumpSumUsd.toLocaleString()}` },
          { label: "Max Peak-to-Trough Dip", value: `-${sim.maxDrawdownPct}%` },
          { label: "Emotional Ride Grade", value: sim.rideLabel },
        ],
        footerLeft: "Data powered by CoinGecko API · Verified on Solana Almanac",
        footerRight: new Date().toISOString().slice(0, 10),
      },
      `solana-almanac-${activeCoin.symbol.toLowerCase()}-${days}d.png`,
    );
  };

  if (!activeCoin) return <div className="card">Loading Time Machine...</div>;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Selector & Horizon Controls */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
          <div>
            <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
              The Solana Time Machine
            </h2>
            <div style={{ fontSize: 13, color: "var(--ink-2)", marginTop: 3 }}>
              Test real &ldquo;What If?&rdquo; Lump Sum vs calm Dollar-Cost Averaging using live CoinGecko historical charts — then export a print-grade receipt.
            </div>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            {([7, 30, 90] as const).map((d) => (
              <button key={d} className={`btn sm ${days === d ? "primary" : ""}`} onClick={() => setDays(d)}>
                {d} Days
              </button>
            ))}
          </div>
        </div>

        {/* Featured Token Pills + Dropdown */}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 14 }}>
          {featuredCoins.map((c) => (
            <button
              key={c.id}
              className={`btn sm ${c.id === activeCoin.id ? "primary" : ""}`}
              onClick={() => onSelectCoin(c.id)}
            >
              {c.symbol}
            </button>
          ))}
          <select
            className="select"
            style={{ marginLeft: "auto", padding: "6px 10px", fontSize: 12.5 }}
            value={activeCoin.id}
            onChange={(e) => onSelectCoin(e.target.value)}
          >
            {coins.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.symbol})
              </option>
            ))}
          </select>
        </div>

        {/* Budget Slider + Preset Chips */}
        <div className="card-soft" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>Investment Budget:</span>
            <span className="mono" style={{ fontSize: 18, fontWeight: 700, color: "var(--emerald)" }}>
              ${budgetUsd.toLocaleString()}
            </span>
            {[50, 100, 250, 1000].map((amt) => (
              <button key={amt} className={`btn sm ${budgetUsd === amt ? "primary" : ""}`} onClick={() => setBudgetUsd(amt)}>
                ${amt}
              </button>
            ))}
          </div>
          <input
            type="range"
            min={25}
            max={2500}
            step={25}
            value={budgetUsd}
            onChange={(e) => setBudgetUsd(Number(e.target.value))}
            style={{ width: 220 }}
          />
        </div>
      </div>

      {/* Main Comparison Chart + Tactile Print Receipt */}
      <div className="hero-grid">
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <div>
              <h3 className="serif" style={{ fontSize: 25, margin: 0 }}>
                Lump Sum vs {dcaSlices}-Step DCA ({activeCoin.symbol})
              </h3>
              <div className="mono" style={{ fontSize: 11.5, display: "flex", gap: 14, flexWrap: "wrap", marginTop: 4 }}>
                <span className="pos">━ Lump Sum (${sim.lumpSumEndUsd.toLocaleString()})</span>
                <span className="iris-txt">╌ Equal DCA (${sim.dcaEndUsd.toLocaleString()})</span>
                <span className="muted">··· Principal (${budgetUsd})</span>
              </div>
            </div>
            <span className={`badge ${sim.dcaBeatLumpSum ? "iris" : "emerald"}`}>
              {sim.dcaBeatLumpSum ? "DCA smoothed the dip" : "Lump Sum led this run"}
            </span>
          </div>

          {loading ? (
            <div style={{ height: 250, display: "grid", placeItems: "center", color: "var(--muted)", fontSize: 13 }}>
              Fetching {days}-day live CoinGecko history for {activeCoin.name}...
            </div>
          ) : curve.length >= 3 ? (
            <svg
              width="100%"
              height="250"
              viewBox={`0 0 ${W} ${H}`}
              style={{ width: "100%", height: 250, display: "block", background: "var(--card-soft)", borderRadius: 12, border: "1px solid var(--rule)" }}
            >
              {[0, 0.5, 1].map((f) => {
                const v = minV + f * span;
                const y = toY(v);
                return (
                  <g key={f}>
                    <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--rule)" strokeDasharray="3 3" />
                    <text x={padL - 8} y={y + 4} textAnchor="end" fill="var(--muted)" fontSize="10" fontFamily="JetBrains Mono">
                      ${Math.round(v).toLocaleString()}
                    </text>
                  </g>
                );
              })}
              {/* Principal baseline */}
              <line x1={padL} y1={baseY} x2={W - padR} y2={baseY} stroke="var(--muted)" strokeDasharray="2 4" strokeWidth="1.2" />
              {/* DCA curve */}
              <path d={dcaPath} fill="none" stroke="var(--iris)" strokeWidth="2.2" strokeDasharray="6 4" strokeLinecap="round" />
              {/* Lump sum curve */}
              <path d={lumpPath} fill="none" stroke="var(--emerald)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              {/* Date ticks */}
              {[0, Math.floor(curve.length / 2), curve.length - 1].map((idx) => (
                <text key={idx} x={toX(idx)} y={H - 8} textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="JetBrains Mono">
                  {new Date(curve[idx].ts).toISOString().slice(5, 10)}
                </text>
              ))}
            </svg>
          ) : (
            <div style={{ padding: 24, color: "var(--muted)", fontSize: 13 }}>No historical chart returned yet.</div>
          )}
        </div>

        {/* Shareable Print Receipt Card */}
        <div className="receipt-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "2px solid var(--rule-strong)", paddingBottom: 8, marginBottom: 10 }}>
              <span className="mono" style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Almanac Receipt · #{days}D
              </span>
              <span className={`badge ${sim.maxDrawdownPct > 22 ? "vermilion" : "emerald"}`}>{sim.rideLabel}</span>
            </div>

            <div style={{ marginBottom: 10 }}>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>If you put ${budgetUsd.toLocaleString()} into {activeCoin.symbol} {days}d ago</div>
              <div className={`mono ${sim.lumpSumReturnPct >= 0 ? "pos" : "neg"}`} style={{ fontSize: 32, fontWeight: 700, marginTop: 2 }}>
                ${sim.lumpSumEndUsd.toLocaleString()}
                <span style={{ fontSize: 15, marginLeft: 8 }}>
                  ({sim.lumpSumReturnPct >= 0 ? "+" : ""}
                  {sim.lumpSumReturnPct}%)
                </span>
              </div>
            </div>

            <div className="receipt-row">
              <span className="muted">{dcaSlices}-Step DCA Ending Value</span>
              <strong className={`mono ${sim.dcaReturnPct >= 0 ? "pos" : "neg"}`}>
                ${sim.dcaEndUsd.toLocaleString()} ({sim.dcaReturnPct >= 0 ? "+" : ""}
                {sim.dcaReturnPct}%)
              </strong>
            </div>
            <div className="receipt-row">
              <span className="muted">Peak Value During Window</span>
              <strong className="mono">${sim.peakLumpSumUsd.toLocaleString()}</strong>
            </div>
            <div className="receipt-row">
              <span className="muted">Deepest Drawdown Felt</span>
              <strong className="mono neg">-{sim.maxDrawdownPct}%</strong>
            </div>
            <div className="receipt-row" style={{ borderBottom: "none" }}>
              <span className="muted">DCA Avg Entry Price</span>
              <strong className="mono">${sim.dcaAvgCost > 1 ? sim.dcaAvgCost.toFixed(2) : sim.dcaAvgCost.toPrecision(4)}</strong>
            </div>
          </div>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn primary" style={{ flex: 1 }} onClick={handleDownloadCard}>
              Download Shareable PNG Card ↓
            </button>
            {activeCoin.mintAddress && (
              <a
                className="btn"
                href={`https://jup.ag/swap/USDC-${activeCoin.mintAddress}`}
                target="_blank"
                rel="noreferrer"
              >
                Jupiter ↗
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
