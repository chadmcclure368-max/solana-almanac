# Solana Almanac — The Daily Long-Tail Consumer Edition

> Built from scratch for the **CoinGecko × Superteam "Long Tail" Hackathon on Solana** — Track: **`Long Tail: Consumer Apps with Coingecko Data`**.

**Live App (Zero Setup):** https://chadmcclure368-max.github.io/solana-almanac/  
**Data Powered By:** [CoinGecko API](https://www.coingecko.com/en/api) & CoinGecko Onchain DEX Data (GeckoTerminal) + live Solana Mainnet RPC.

---

## Why We Built Solana Almanac

Most crypto dashboards overwhelm everyday Solana users with dark-mode neon noise and 40 unreadable numbers. **Solana Almanac** reimagines Solana's long tail as a **calm, warm Swiss-Editorial daily companion** (archival paper palette `#F6F3EC` + `Instrument Serif` display typography + optional Ink Mode) that anyone can open over morning coffee, understand in 5 seconds, and share with friends.

### 4 Live Consumer Experiences
1. **The Morning Brief (Daily Visual Long-Tail Edition):** Automatically highlights the top live Solana ecosystem mover from CoinGecko, translates raw volume & 24h momentum into plain-English storytelling (*"Breakout Wave"*, *"Steady Climb"*, *"Sharp Pullback"*), verifies live Solana Mainnet supply/freeze authority into a readable **Solana RPC Safety Seal**, pairs a searchable 36-token **Long-Tail Discovery Deck** (with persistent `localStorage` Watchlist & Jupiter swap links) alongside a live **Fresh on Solana DEXs** liquidity sidebar.
2. **The Solana Time Machine ("What If?" Lump Sum vs Weekly DCA + Shareable PNG Receipt):** Pick any live Solana token, budget, and horizon (`7d` / `30d` / `90d`) using real CoinGecko `/market_chart` history to compare Lump Sum vs Equal-Step DCA, see the exact peak-to-trough emotional ride grade, and **download a print-grade 1200×675 archival PNG receipt** in one tap.
3. **My Solana Story (Human-Readable Mainnet Wallet Portrait):** Connect Phantom/Solflare or paste any Solana Mainnet address to read live SOL + 16 SPL token balances directly via chunked Solana RPC, priced live through CoinGecko v3 — rendered into a warm Allocation Donut, **Portfolio Personality Archetype** (*"The Sovereign Vault"*, *"Solana Core Believer"*, *"Long-Tail Collector"*, *"Balanced Explorer"*), 24-hour dollar pulse, and 1-tap **Exportable Wallet Story PNG**.
4. **Higher or Lower — Solana Long-Tail Edition:** A fast, addictive consumer trivia game pitting 36 live CoinGecko Solana tokens head-to-head on real **Market Cap** or **24h Volume**, complete with 7d sparklines, streak counter, and persistent best score.

---

## Verified Live Screenshots (Desktop 1440×900 & Mobile 390×844)

| 1. The Morning Brief | 2. Time Machine & Shareable Receipt |
|---|---|
| ![Morning Brief](docs/screenshots/01-morning-brief.png) | ![Time Machine](docs/screenshots/02-time-machine.png) |

| 3. My Solana Story (Live Mainnet Wallet) | 4. Higher or Lower Game |
|---|---|
| ![Wallet Story](docs/screenshots/03-wallet-story.png) | ![Higher or Lower](docs/screenshots/04-higher-lower.png) |

---

## How CoinGecko API Is Used
- **`GET /api/v3/coins/markets?category=solana-ecosystem&per_page=36&sparkline=true&price_change_percentage=1h,24h,7d`** — powers The Morning Brief lead story, 36-token Discovery Deck, 7d gradient sparklines, and the Higher or Lower game.
- **`GET /api/v3/coins/{id}/market_chart?vs_currency=usd&days=7|30|90`** — drives real historical Lump Sum vs Weekly DCA simulation in Time Machine (with graceful fallback to live 7d sparklines on rate-limit bursts).
- **`GET /api/v3/simple/price?ids=...&include_24hr_change=true`** — prices live Solana Mainnet wallet holdings and computes 24-hour dollar pulse with zero CORS issues.
- **CoinGecko Onchain DEX API (`GET /networks/solana/trending_pools`)** — powers the *Fresh on Solana DEXs* sidebar with plain-English pool depth grades.
- Includes smart TTL caching, 429 exponential retry-backoff, live API call/cache telemetry, visible **Data powered by CoinGecko API** attribution, and an optional in-app Demo/Pro API Key switcher.

## How Solana Is Used
- **Direct Solana Mainnet RPC (`solana-rpc.publicnode.com`)**: Live slot telemetry in the masthead (`getSlot`), real-time token **Safety Seal** verification (`getParsedAccountInfo` checking `mintAuthority === null` and `freezeAuthority === null`), and live wallet balance scanning (`getBalanceAndContext` + deterministic 8-account chunked SPL ATA `getMultipleParsedAccounts` via `@solana/web3.js` and `@solana/spl-token`).
- **Solana Wallet & Ecosystem Actions**: Native Phantom / Solflare browser wallet connect (`window.phantom.solana` / `window.solana`) and 1-tap Jupiter swap deep links (`jup.ag/swap/USDC-{mint}`).

---

## Setup & Running Locally

```bash
git clone https://github.com/chadmcclure368-max/solana-almanac.git
cd solana-almanac
cp .env.example .env   # Optional: works out of the box with CoinGecko Public API!
npm install
npm test               # Runs deterministic Time Machine DCA & Wallet Archetype unit tests
npm run dev            # Starts local Vite dev server
```

## License
MIT © 2026 Solana Almanac Contributors
