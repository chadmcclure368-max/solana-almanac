import React, { useEffect, useMemo, useState } from "react";
import type { AlmanacCoin, TrendingDexPool } from "../lib/coingecko";
import { classifyTokenMood, gradePoolDepth } from "../lib/almanacMath";
import { verifyTokenSafetySeal, type OnChainSafetySeal } from "../lib/solanaRpc";
import { Sparkline } from "./Sparkline";

interface Props {
  coins: AlmanacCoin[];
  dexPools: TrendingDexPool[];
  watchlist: string[];
  onToggleWatch: (coinId: string) => void;
  onOpenTimeMachine: (coinId: string) => void;
}

type FilterMode = "all" | "breakouts" | "long_tail" | "watchlist";

function fmtPrice(p: number): string {
  if (p >= 1000) return `$${p.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  if (p >= 1) return `$${p.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (p >= 0.01) return `$${p.toFixed(4)}`;
  return `$${p.toExponential(2)}`;
}

function fmtCompact(v: number): string {
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `$${(v / 1e3).toFixed(0)}K`;
  return `$${v.toFixed(0)}`;
}

export const MorningBrief: React.FC<Props> = ({
  coins,
  dexPools,
  watchlist,
  onToggleWatch,
  onOpenTimeMachine,
}) => {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [query, setQuery] = useState<string>("");
  const [heroSeal, setHeroSeal] = useState<OnChainSafetySeal | null>(null);

  // Pick a genuine non-stablecoin mover with a rich sparkline for the Lead Editorial Feature
  const heroCoin = useMemo(() => {
    const candidates = coins.filter(
      (c) =>
        !["USDT", "USDC", "USD1", "USDS", "FDUSD", "PYUSD", "DAI"].includes(c.symbol) &&
        c.sparkline7d.length >= 12,
    );
    if (candidates.length === 0) return coins[0] ?? null;
    // Prefer a strong Solana-native mover with a known mint so the live RPC Safety Seal renders!
    const withMint = candidates.filter((c) => Boolean(c.mintAddress));
    const pool = withMint.length >= 3 ? withMint : candidates;
    return [...pool].sort((a, b) => Math.abs(b.change24hPct) - Math.abs(a.change24hPct))[0];
  }, [coins]);

  useEffect(() => {
    let active = true;
    if (!heroCoin?.mintAddress) {
      setHeroSeal(null);
      return;
    }
    verifyTokenSafetySeal(heroCoin.mintAddress).then((seal) => {
      if (active) setHeroSeal(seal);
    });
    return () => {
      active = false;
    };
  }, [heroCoin?.mintAddress]);

  const median24h = useMemo(() => {
    const vals = coins
      .filter((c) => !["USDT", "USDC", "USD1", "USDS", "PYUSD"].includes(c.symbol))
      .map((c) => c.change24hPct)
      .sort((a, b) => a - b);
    if (vals.length === 0) return 0;
    return vals[Math.floor(vals.length / 2)];
  }, [coins]);

  const filteredCoins = useMemo(() => {
    const q = query.trim().toLowerCase();
    return coins
      .filter((c) => !["USDT", "USDC", "USD1", "USDS", "FDUSD", "PYUSD"].includes(c.symbol))
      .filter((c) => {
        if (q && !c.name.toLowerCase().includes(q) && !c.symbol.toLowerCase().includes(q)) return false;
        if (filter === "breakouts") return c.change24hPct >= 5;
        if (filter === "long_tail") return c.marketCapUsd > 0 && c.marketCapUsd < 350_000_000;
        if (filter === "watchlist") return watchlist.includes(c.id);
        return true;
      });
  }, [coins, filter, query, watchlist]);

  const heroMood = heroCoin
    ? classifyTokenMood(heroCoin.symbol, heroCoin.change24hPct, heroCoin.change7dPct, heroCoin.volume24hUsd, heroCoin.marketCapUsd)
    : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* Front-Page Editorial Hero + Live On-Chain DEX Sidebar */}
      <div className="hero-grid">
        {heroCoin && heroMood ? (
          <article className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <span className="badge neutral" style={{ textTransform: "uppercase", letterSpacing: "0.06em" }}>
                  Lead Story · Mover of the Hour
                </span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <span className={`badge ${heroMood.tone}`}>{heroMood.label}</span>
                  {heroSeal && heroSeal.fixedSupply !== null && (
                    <span className={`badge ${heroSeal.fixedSupply && heroSeal.unfreezable ? "emerald" : "amber"}`}>
                      {heroSeal.fixedSupply && heroSeal.unfreezable
                        ? "Solana RPC Seal: Fixed Supply · Unfreezable"
                        : "Solana RPC: Authority Active"}
                    </span>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
                {heroCoin.image && <img src={heroCoin.image} alt={heroCoin.symbol} className="token-avatar" style={{ width: 48, height: 48 }} />}
                <div style={{ flex: 1 }}>
                  <h2 className="serif" style={{ fontSize: "clamp(28px, 3vw, 40px)", margin: 0, lineHeight: 1.05 }}>
                    {heroCoin.name} <span className="muted">({heroCoin.symbol})</span>
                  </h2>
                  <div style={{ fontSize: 13.5, color: "var(--ink-2)", marginTop: 4, lineHeight: 1.5 }}>
                    {heroMood.summary} Broad Solana ecosystem median is{" "}
                    <strong className="mono">
                      {median24h >= 0 ? "+" : ""}
                      {median24h.toFixed(1)}%
                    </strong>{" "}
                    today.
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="mono" style={{ fontSize: 26, fontWeight: 700 }}>
                    {fmtPrice(heroCoin.priceUsd)}
                  </div>
                  <div className={`mono ${heroCoin.change24hPct >= 0 ? "pos" : "neg"}`} style={{ fontSize: 13.5, fontWeight: 600 }}>
                    {heroCoin.change24hPct >= 0 ? "+" : ""}
                    {heroCoin.change24hPct.toFixed(2)}% (24h)
                  </div>
                </div>
              </div>

              {/* Full-bleed smooth 7-day spline */}
              <div
                style={{
                  background: "var(--card-soft)",
                  border: "1px solid var(--rule)",
                  borderRadius: 12,
                  padding: "12px 14px 8px",
                  marginTop: 12,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                  <span>7-Day Price Pulse (Live CoinGecko Sparkline)</span>
                  <span className="mono">
                    MCap {fmtCompact(heroCoin.marketCapUsd)} · 24h Vol {fmtCompact(heroCoin.volume24hUsd)}
                  </span>
                </div>
                <Sparkline data={heroCoin.sparkline7d} positive={heroCoin.change7dPct >= 0} height={96} strokeWidth={2.4} />
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button className="btn primary" onClick={() => onOpenTimeMachine(heroCoin.id)}>
                  Run Time Machine on {heroCoin.symbol} →
                </button>
                <button className="btn" onClick={() => onToggleWatch(heroCoin.id)}>
                  {watchlist.includes(heroCoin.id) ? "★ Saved to Watchlist" : "☆ Save to Watchlist"}
                </button>
              </div>
              {heroCoin.mintAddress && (
                <a
                  className="btn sm"
                  href={`https://jup.ag/swap/USDC-${heroCoin.mintAddress}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Swap on Jupiter ↗
                </a>
              )}
            </div>
          </article>
        ) : (
          <div className="card">Loading live CoinGecko Solana edition...</div>
        )}

        {/* Right Editorial Column: Fresh on Solana DEXs */}
        <aside className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderBottom: "1px solid var(--rule)", paddingBottom: 10 }}>
            <div>
              <h3 className="serif" style={{ fontSize: 24, margin: 0 }}>
                Fresh on Solana DEXs
              </h3>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Plain-English liquidity grades · CoinGecko Onchain</div>
            </div>
            <span className="badge iris">{dexPools.length} live</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 330, overflowY: "auto" }}>
            {dexPools.slice(0, 6).map((p) => {
              const depth = gradePoolDepth(p.reserveUsd);
              const buyShare = p.buys24h + p.sells24h > 0 ? Math.round((p.buys24h / (p.buys24h + p.sells24h)) * 100) : 50;
              return (
                <div
                  key={p.poolAddress}
                  className="card-soft"
                  style={{ padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <strong style={{ fontSize: 13 }}>{p.name}</strong>
                    <span className={`mono ${p.change24hPct >= 0 ? "pos" : "neg"}`} style={{ fontSize: 12.5, fontWeight: 600 }}>
                      {p.change24hPct >= 0 ? "+" : ""}
                      {p.change24hPct.toFixed(1)}%
                    </span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 11.5 }}>
                    <span className={`badge ${depth.tone}`}>{depth.label}</span>
                    <span className="mono muted">
                      Liq {fmtCompact(p.reserveUsd)} · {buyShare}% buys
                    </span>
                  </div>
                </div>
              );
            })}
            {dexPools.length === 0 && (
              <div style={{ fontSize: 12.5, color: "var(--muted)", padding: 12 }}>
                Streaming live Raydium, Orca &amp; Meteora long-tail pools...
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Discovery Deck Filter Bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h3 className="serif" style={{ fontSize: 30, margin: 0 }}>
            The Long-Tail Discovery Deck
          </h3>
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
            Curated Solana ecosystem tokens translated into calm visuals — save favorites or jump straight into Time Machine.
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <input
            className="input"
            style={{ width: 190, padding: "7px 11px", fontSize: 12.5 }}
            placeholder="Search token or symbol..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {(
            [
              ["all", "All Solana"],
              ["breakouts", "Breakouts (+5%)"],
              ["long_tail", "Long Tail (<$350M)"],
              ["watchlist", `Watchlist (${watchlist.length})`],
            ] as const
          ).map(([id, label]) => (
            <button key={id} className={`btn sm ${filter === id ? "primary" : ""}`} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Editorial Discovery Cards */}
      <div className="token-grid">
        {filteredCoins.slice(0, 12).map((coin) => {
          const mood = classifyTokenMood(coin.symbol, coin.change24hPct, coin.change7dPct, coin.volume24hUsd, coin.marketCapUsd);
          const saved = watchlist.includes(coin.id);
          return (
            <div key={coin.id} className="token-card">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {coin.image && <img src={coin.image} alt={coin.symbol} className="token-avatar" />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <strong style={{ fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {coin.name}
                    </strong>
                    {coin.marketCapRank && (
                      <span className="mono muted" style={{ fontSize: 11 }}>
                        #{coin.marketCapRank}
                      </span>
                    )}
                  </div>
                  <div className="mono muted" style={{ fontSize: 11.5 }}>
                    {coin.symbol} · MCap {fmtCompact(coin.marketCapUsd)}
                  </div>
                </div>
                <button
                  className="btn sm"
                  style={{ padding: "4px 9px" }}
                  title={saved ? "Remove from Watchlist" : "Save to Watchlist"}
                  onClick={() => onToggleWatch(coin.id)}
                >
                  {saved ? "★" : "☆"}
                </button>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span className="mono" style={{ fontSize: 19, fontWeight: 700 }}>
                  {fmtPrice(coin.priceUsd)}
                </span>
                <span className={`badge ${coin.change24hPct >= 0 ? "emerald" : "vermilion"} mono`}>
                  {coin.change24hPct >= 0 ? "+" : ""}
                  {coin.change24hPct.toFixed(1)}%
                </span>
              </div>

              <Sparkline data={coin.sparkline7d} positive={coin.change7dPct >= 0} height={46} strokeWidth={1.9} />

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, paddingTop: 4, borderTop: "1px solid var(--rule)" }}>
                <span className={`badge ${mood.tone}`}>{mood.label}</span>
                <button className="btn sm" onClick={() => onOpenTimeMachine(coin.id)}>
                  Time Machine →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
