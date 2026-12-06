import React, { useCallback, useEffect, useMemo, useState } from "react";
import { classifyWalletArchetype, type WalletHoldingStory } from "../lib/almanacMath";
import { fetchWalletTokenPrices } from "../lib/coingecko";
import { connectInjectedSolanaWallet, fetchSolanaWalletHoldings } from "../lib/solanaRpc";
import { downloadEditorialShareCard } from "../lib/shareCard";

const PRESETS = [
  { label: "Solana Whale", addr: "5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9" },
  { label: "Jupiter Treasury", addr: "2AQdpHJ2JpcEgPiATUXjQxA8QmafFegfQwSLWSprPicm" },
  { label: "Builder Wallet", addr: "DPNfcsBGb9T8GYZ3VQ66W5gQHnb5REGdTKzyXj5Uycwq" },
];

const DONUT_PALETTE = ["#0B7A4B", "#5B3FE8", "#C94A2A", "#D98A1A", "#26789E", "#6F7A72"];

export const WalletStory: React.FC = () => {
  const [addr, setAddr] = useState<string>(PRESETS[0].addr);
  const [holdings, setHoldings] = useState<WalletHoldingStory[]>([]);
  const [slot, setSlot] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);

  const scan = useCallback(async (target: string) => {
    const clean = target.trim();
    if (!clean) return;
    setLoading(true);
    setErr(null);
    try {
      const { slot: rpcSlot, balances } = await fetchSolanaWalletHoldings(clean);
      setSlot(rpcSlot);
      if (balances.length === 0) {
        setHoldings([]);
        return;
      }
      const prices = await fetchWalletTokenPrices(balances.map((b) => b.mint));
      const rows: WalletHoldingStory[] = balances
        .map((b) => {
          const info = prices.get(b.mint);
          const priceUsd = info?.priceUsd ?? (b.isStable ? 1.0 : 0);
          return {
            symbol: info?.symbol || b.symbol,
            name: info?.name || b.name,
            mint: b.mint,
            balance: b.balance,
            priceUsd,
            valueUsd: b.balance * priceUsd,
            change24hPct: info?.change24hPct ?? 0,
            isStable: b.isStable,
            isCoreSol: b.isCoreSol,
          };
        })
        .filter((h) => h.valueUsd >= 0.01)
        .sort((a, b) => b.valueUsd - a.valueUsd);
      setHoldings(rows);
    } catch (e) {
      setErr(String((e as Error)?.message ?? e));
      setHoldings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    scan(addr);
  }, []);

  const story = useMemo(() => classifyWalletArchetype(holdings), [holdings]);

  const handleConnect = async () => {
    try {
      const pk = await connectInjectedSolanaWallet();
      if (pk) {
        setAddr(pk);
        scan(pk);
      } else {
        setErr("No Phantom/Solflare extension detected in this browser — paste any Solana Mainnet address above to read its live portrait.");
      }
    } catch (e) {
      setErr(String((e as Error)?.message ?? e));
    }
  };

  // Build SVG Donut slices cleanly (top 5 + Others)
  const slices = useMemo(() => {
    if (story.totalNavUsd <= 0) return [];
    const top = holdings.slice(0, 5);
    const restUsd = holdings.slice(5).reduce((s, h) => s + h.valueUsd, 0);
    const items = top.map((h) => ({ label: h.symbol, value: h.valueUsd }));
    if (restUsd > 0.01) items.push({ label: "Other SPL", value: restUsd });

    const r = 68;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    return items.map((it, i) => {
      const frac = it.value / story.totalNavUsd;
      const dash = frac * circ;
      const seg = {
        ...it,
        pct: (frac * 100).toFixed(1),
        color: DONUT_PALETTE[i % DONUT_PALETTE.length],
        dash,
        circ,
        offset,
      };
      offset += dash;
      return seg;
    });
  }, [holdings, story.totalNavUsd]);

  const handleExportPng = () => {
    downloadEditorialShareCard(
      {
        kicker: `My Solana Story · ${addr.slice(0, 5)}…${addr.slice(-4)}`,
        headline: story.archetype,
        subline: story.tagline,
        bigMetricLabel: "Live On-Chain Portfolio Value",
        bigMetricValue: `$${story.totalNavUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
        bigMetricPositive: story.pnl24hUsd >= 0,
        rows: [
          {
            label: "24-Hour Dollar Pulse",
            value: `${story.pnl24hUsd >= 0 ? "+" : "-"}$${Math.abs(story.pnl24hUsd).toLocaleString()} (${story.pnl24hPct >= 0 ? "+" : ""}${story.pnl24hPct}%)`,
          },
          { label: "Stablecoin Cushion", value: `${story.stablePct}%` },
          { label: "Core SOL & LSTs", value: `${story.solCorePct}%` },
          { label: "Long-Tail Solana Assets", value: `${story.longTailPct}%` },
          { label: "Diversification Score", value: `${story.diversificationScore} / 100` },
        ],
        footerLeft: "Solana Mainnet RPC + CoinGecko API · Solana Almanac",
        footerRight: slot ? `Slot ${slot.toLocaleString()}` : "Solana Mainnet",
      },
      `solana-story-${addr.slice(0, 6)}.png`,
    );
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {/* Address Input + Wallet Connect */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
          <div>
            <h2 className="serif" style={{ fontSize: 34, margin: 0 }}>
              My Solana Story
            </h2>
            <div style={{ fontSize: 13, color: "var(--ink-2)", marginTop: 3 }}>
              A calm, human-readable portrait of any Solana Mainnet wallet — live RPC balances priced with CoinGecko API
              {slot ? ` · Slot ${slot.toLocaleString()}` : ""}.
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button className="btn iris" onClick={handleConnect}>
              Connect Phantom / Solflare
            </button>
            <button className="btn primary" disabled={holdings.length === 0} onClick={handleExportPng}>
              Export Story PNG ↓
            </button>
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
          <input
            className="input mono"
            style={{ flex: "1 1 320px", fontSize: 12.5 }}
            placeholder="Paste ANY Solana Mainnet address..."
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && scan(addr)}
          />
          <button className="btn emerald" disabled={loading} onClick={() => scan(addr)}>
            {loading ? "Reading Solana Mainnet..." : "Read Wallet Story"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>Try live Mainnet wallets:</span>
          {PRESETS.map((p) => (
            <button
              key={p.addr}
              className={`btn sm ${addr === p.addr ? "primary" : ""}`}
              onClick={() => {
                setAddr(p.addr);
                scan(p.addr);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
        {err && <div className="neg" style={{ fontSize: 12.5, marginTop: 10 }}>{err}</div>}
      </div>

      {/* Editorial Archetype + Donut Portrait */}
      <div className="hero-grid">
        <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
              <span className="badge iris">Portfolio Personality Stamp</span>
              <span className="badge neutral mono">Diversification {story.diversificationScore}/100</span>
            </div>
            <h3 className="serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.04 }}>
              {story.archetype}
            </h3>
            <div style={{ fontSize: 14, fontStyle: "italic", color: "var(--ink-2)", marginTop: 4 }}>{story.tagline}</div>
            <p style={{ fontSize: 13.5, lineHeight: 1.6, color: "var(--ink)", marginTop: 12, marginBottom: 0 }}>{story.digest}</p>
          </div>

          <div className="kpi-strip">
            <div className="kpi-box">
              <div className="kpi-label">Total On-Chain Value</div>
              <div className="kpi-val mono pos">
                ${story.totalNavUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">24h Dollar Pulse</div>
              <div className={`kpi-val mono ${story.pnl24hUsd >= 0 ? "pos" : "neg"}`}>
                {story.pnl24hUsd >= 0 ? "+" : "-"}$
                {Math.abs(story.pnl24hUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="kpi-box">
              <div className="kpi-label">Asset Mix</div>
              <div className="mono" style={{ fontSize: 12.5, fontWeight: 600, marginTop: 4 }}>
                {story.stablePct}% Stable · {story.solCorePct}% SOL · {story.longTailPct}% Long-Tail
              </div>
            </div>
          </div>
        </div>

        {/* Clean SVG Allocation Donut */}
        <div className="card" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12 }}>
          <div style={{ width: "100%", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <h3 className="serif" style={{ fontSize: 24, margin: 0 }}>
              Allocation Mix
            </h3>
            <span className="mono muted" style={{ fontSize: 11.5 }}>
              {holdings.length} live assets
            </span>
          </div>
          <svg width="180" height="180" viewBox="0 0 180 180">
            <circle cx="90" cy="90" r="68" fill="none" stroke="var(--rule)" strokeWidth="22" />
            {slices.map((s) => (
              <circle
                key={s.label}
                cx="90"
                cy="90"
                r="68"
                fill="none"
                stroke={s.color}
                strokeWidth="22"
                strokeDasharray={`${s.dash} ${s.circ - s.dash}`}
                strokeDashoffset={-s.offset}
                transform="rotate(-90 90 90)"
              />
            ))}
            <text x="90" y="86" textAnchor="middle" fill="var(--ink)" fontSize="14" fontWeight="700" fontFamily="JetBrains Mono">
              {holdings.length}
            </text>
            <text x="90" y="103" textAnchor="middle" fill="var(--muted)" fontSize="10" fontFamily="Plus Jakarta Sans">
              TOKENS
            </text>
          </svg>
          <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 6 }}>
            {slices.map((s) => (
              <div key={s.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5 }}>
                <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ width: 9, height: 9, borderRadius: "50%", background: s.color, display: "inline-block" }} />
                  <strong>{s.label}</strong>
                </span>
                <span className="mono muted">
                  {s.pct}% · ${s.value.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Clean Consumer Holdings Ledger */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <h3 className="serif" style={{ fontSize: 24, margin: 0 }}>
            Live On-Chain Holdings
          </h3>
          <span className="mono muted" style={{ fontSize: 11.5 }}>
            Verified directly on Solana Mainnet RPC
          </span>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ textAlign: "left", borderBottom: "1px solid var(--rule)", color: "var(--muted)", fontSize: 11.5, textTransform: "uppercase" }}>
                <th style={{ padding: "8px 6px" }}>Asset</th>
                <th style={{ padding: "8px 6px" }}>Balance</th>
                <th style={{ padding: "8px 6px" }}>CoinGecko Price</th>
                <th style={{ padding: "8px 6px" }}>24h Move</th>
                <th style={{ padding: "8px 6px", textAlign: "right" }}>USD Value</th>
              </tr>
            </thead>
            <tbody>
              {holdings.map((h) => (
                <tr key={h.mint} style={{ borderBottom: "1px dashed var(--rule)" }}>
                  <td style={{ padding: "10px 6px" }}>
                    <strong>{h.symbol}</strong>{" "}
                    <span className="muted" style={{ fontSize: 12 }}>
                      {h.name}
                    </span>
                  </td>
                  <td className="mono" style={{ padding: "10px 6px" }}>
                    {h.balance.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                  </td>
                  <td className="mono" style={{ padding: "10px 6px" }}>
                    ${h.priceUsd >= 1 ? h.priceUsd.toFixed(2) : h.priceUsd.toPrecision(4)}
                  </td>
                  <td className={`mono ${h.change24hPct >= 0 ? "pos" : "neg"}`} style={{ padding: "10px 6px" }}>
                    {h.change24hPct >= 0 ? "+" : ""}
                    {h.change24hPct.toFixed(1)}%
                  </td>
                  <td className="mono" style={{ padding: "10px 6px", textAlign: "right", fontWeight: 700 }}>
                    ${h.valueUsd.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
              {holdings.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} style={{ padding: 18, color: "var(--muted)" }}>
                    No tracked SPL balances &gt;= $0.01 found for this address.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
