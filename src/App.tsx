import React, { useEffect, useState } from "react";
import {
  fetchSolanaAlmanacCoins,
  fetchTrendingSolanaPools,
  getCoinGeckoKeyConfig,
  setCoinGeckoKeyConfig,
  subscribeTelemetry,
  type AlmanacCoin,
  type ApiTelemetry,
  type CoinGeckoKeyConfig,
  type TrendingDexPool,
} from "./lib/coingecko";
import { fetchMainnetSlot } from "./lib/solanaRpc";
import { MorningBrief } from "./components/MorningBrief";
import { TimeMachine } from "./components/TimeMachine";
import { WalletStory } from "./components/WalletStory";
import { HigherLowerGame } from "./components/HigherLowerGame";

type TabId = "brief" | "timemachine" | "wallet" | "game";

export const App: React.FC = () => {
  const [tab, setTab] = useState<TabId>("brief");
  const [theme, setTheme] = useState<"paper" | "ink">("paper");
  const [coins, setCoins] = useState<AlmanacCoin[]>([]);
  const [dexPools, setDexPools] = useState<TrendingDexPool[]>([]);
  const [slot, setSlot] = useState<number | null>(null);
  const [selectedCoinId, setSelectedCoinId] = useState<string>("jupiter-exchange-solana");
  const [telemetry, setTelemetry] = useState<ApiTelemetry>({ liveCalls: 0, cacheHits: 0, mode: "public" });
  const [keyModalOpen, setKeyModalOpen] = useState<boolean>(false);
  const [keyDraft, setKeyDraft] = useState<CoinGeckoKeyConfig>(getCoinGeckoKeyConfig);

  const [watchlist, setWatchlist] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("almanac_watchlist") || "[]");
      return Array.isArray(saved) && saved.length > 0 ? saved : ["solana", "jupiter-exchange-solana", "bonk"];
    } catch {
      return ["solana", "jupiter-exchange-solana", "bonk"];
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme === "ink" ? "ink" : "paper");
  }, [theme]);

  useEffect(() => subscribeTelemetry(setTelemetry), []);

  const loadEdition = async () => {
    const [ecoRes, poolRes, slotRes] = await Promise.allSettled([
      fetchSolanaAlmanacCoins(),
      fetchTrendingSolanaPools(),
      fetchMainnetSlot(),
    ]);
    if (ecoRes.status === "fulfilled" && ecoRes.value.length > 0) {
      setCoins(ecoRes.value);
    }
    if (poolRes.status === "fulfilled") {
      setDexPools(poolRes.value);
    }
    if (slotRes.status === "fulfilled" && slotRes.value) {
      setSlot(slotRes.value);
    }
  };

  useEffect(() => {
    loadEdition();
  }, []);

  const toggleWatch = (coinId: string) => {
    setWatchlist((prev) => {
      const next = prev.includes(coinId) ? prev.filter((x) => x !== coinId) : [...prev, coinId];
      try {
        localStorage.setItem("almanac_watchlist", JSON.stringify(next));
      } catch {
        // ignore quota
      }
      return next;
    });
  };

  const openTimeMachine = (coinId: string) => {
    setSelectedCoinId(coinId);
    setTab("timemachine");
  };

  const saveKeyConfig = () => {
    setCoinGeckoKeyConfig(keyDraft);
    setKeyModalOpen(false);
    loadEdition();
  };

  const editionDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="shell">
      {/* Editorial Masthead */}
      <header className="masthead">
        <div className="masthead-meta">
          <span>VOL. I · {editionDate}</span>
          <span className="mono">
            SOLANA MAINNET {slot ? `SLOT ${slot.toLocaleString()}` : "LIVE"} · {coins.length} LONG-TAIL TOKENS INDEXED
          </span>
        </div>
        <div className="masthead-main">
          <div>
            <h1 className="serif brand-title">Solana Almanac</h1>
            <div className="brand-sub">
              The calm daily edition for Solana&apos;s long tail — plain-English discovery, Time Machine receipts, wallet stories &amp; trivia.
            </div>
          </div>

          <div className="pill-row">
            <span className="status-pill">
              <span className="dot" />
              CoinGecko API ({telemetry.mode.toUpperCase()})
            </span>
            <button className="btn sm" onClick={() => setTheme((t) => (t === "paper" ? "ink" : "paper"))}>
              {theme === "paper" ? "Ink Mode" : "Paper Mode"}
            </button>
            <button className="btn sm" onClick={() => setKeyModalOpen(true)}>
              API Key
            </button>
          </div>
        </div>
      </header>

      {/* Consumer Navigation */}
      <nav className="nav-tabs" aria-label="Primary sections">
        <button className={`nav-tab ${tab === "brief" ? "active" : ""}`} onClick={() => setTab("brief")}>
          1. The Morning Brief
        </button>
        <button className={`nav-tab ${tab === "timemachine" ? "active" : ""}`} onClick={() => setTab("timemachine")}>
          2. Time Machine &amp; DCA
        </button>
        <button className={`nav-tab ${tab === "wallet" ? "active" : ""}`} onClick={() => setTab("wallet")}>
          3. My Solana Story
        </button>
        <button className={`nav-tab ${tab === "game" ? "active" : ""}`} onClick={() => setTab("game")}>
          4. Higher or Lower Game
        </button>
      </nav>

      {/* Active Consumer Experience */}
      <main>
        {tab === "brief" && (
          <MorningBrief
            coins={coins}
            dexPools={dexPools}
            watchlist={watchlist}
            onToggleWatch={toggleWatch}
            onOpenTimeMachine={openTimeMachine}
          />
        )}
        {tab === "timemachine" && (
          <TimeMachine coins={coins} selectedCoinId={selectedCoinId} onSelectCoin={setSelectedCoinId} />
        )}
        {tab === "wallet" && <WalletStory />}
        {tab === "game" && <HigherLowerGame coins={coins} />}
      </main>

      {/* CoinGecko Official Attribution Footer */}
      <footer className="footer-bar">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="badge emerald">Data powered by CoinGecko API</span>
          <span>
            Live market prices, 7d–90d historical charts &amp; Solana DEX liquidity powered by{" "}
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
              CoinGecko API
            </a>{" "}
            &amp; GeckoTerminal. On-chain balances &amp; supply seals verified directly on Solana Mainnet RPC.
          </span>
        </div>
        <div className="mono">
          API Calls: {telemetry.liveCalls} (Cache hits: {telemetry.cacheHits}) ·{" "}
          <a href="https://github.com/chadmcclure368-max/solana-almanac" target="_blank" rel="noreferrer" style={{ textDecoration: "underline" }}>
            GitHub ↗
          </a>
        </div>
      </footer>

      {/* Optional CoinGecko Demo / Pro Key Modal */}
      {keyModalOpen && (
        <div className="modal-backdrop" onClick={() => setKeyModalOpen(false)}>
          <div className="card" style={{ maxWidth: 440, width: "100%" }} onClick={(e) => e.stopPropagation()}>
            <h3 className="serif" style={{ fontSize: 26, margin: "0 0 6px" }}>
              CoinGecko API Settings
            </h3>
            <p style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 0 }}>
              Solana Almanac runs out of the box on CoinGecko Public API. Add an optional Demo or Pro API key in your browser session for higher rate limits.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              <select
                className="select"
                value={keyDraft.mode}
                onChange={(e) => setKeyDraft({ ...keyDraft, mode: e.target.value as CoinGeckoKeyConfig["mode"] })}
              >
                <option value="public">Public Free API (No Key Needed)</option>
                <option value="demo">CoinGecko Demo API Key (x-cg-demo-api-key)</option>
                <option value="pro">CoinGecko Pro API Key (x-cg-pro-api-key)</option>
              </select>
              {keyDraft.mode !== "public" && (
                <input
                  className="input mono"
                  type="password"
                  placeholder="CG-xxxxxxxxxxxxxxxx"
                  value={keyDraft.apiKey}
                  onChange={(e) => setKeyDraft({ ...keyDraft, apiKey: e.target.value })}
                />
              )}
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
                <button className="btn" onClick={() => setKeyModalOpen(false)}>
                  Cancel
                </button>
                <button className="btn primary" onClick={saveKeyConfig}>
                  Save &amp; Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
