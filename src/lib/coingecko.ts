/**
 * Live CoinGecko API v3 + CoinGecko Onchain DEX (GeckoTerminal) Client.
 * 100% CORS-open endpoints, smart caching, 429 retry-backoff, and optional Demo/Pro API Key support.
 */
import type { PricePoint } from "./almanacMath";

export interface AlmanacCoin {
  id: string;
  symbol: string;
  name: string;
  image: string;
  priceUsd: number;
  marketCapUsd: number;
  marketCapRank: number | null;
  volume24hUsd: number;
  change1hPct: number;
  change24hPct: number;
  change7dPct: number;
  sparkline7d: number[];
  mintAddress: string | null;
}

export interface TrendingDexPool {
  poolAddress: string;
  name: string;
  dexId: string;
  baseSymbol: string;
  baseMint: string;
  priceUsd: number;
  reserveUsd: number;
  volume24hUsd: number;
  change24hPct: number;
  buys24h: number;
  sells24h: number;
}

export interface CoinGeckoKeyConfig {
  mode: "public" | "demo" | "pro";
  apiKey: string;
}

export interface ApiTelemetry {
  liveCalls: number;
  cacheHits: number;
  mode: "public" | "demo" | "pro";
}

const GT_BASE = "https://api.geckoterminal.com/api/v2";
const CACHE = new Map<string, { ts: number; ttl: number; data: unknown }>();

let keyCfg: CoinGeckoKeyConfig = {
  mode: (import.meta.env?.VITE_COINGECKO_PRO_KEY as string)
    ? "pro"
    : (import.meta.env?.VITE_COINGECKO_DEMO_KEY as string)
    ? "demo"
    : "public",
  apiKey:
    (import.meta.env?.VITE_COINGECKO_PRO_KEY as string) ||
    (import.meta.env?.VITE_COINGECKO_DEMO_KEY as string) ||
    "",
};

const telemetry: ApiTelemetry = { liveCalls: 0, cacheHits: 0, mode: keyCfg.mode };
const listeners = new Set<(t: ApiTelemetry) => void>();

export function setCoinGeckoKeyConfig(cfg: CoinGeckoKeyConfig) {
  keyCfg = { mode: cfg.mode, apiKey: cfg.apiKey.trim() };
  telemetry.mode = keyCfg.mode;
  CACHE.clear();
  listeners.forEach((fn) => fn({ ...telemetry }));
}

export function getCoinGeckoKeyConfig(): CoinGeckoKeyConfig {
  return { ...keyCfg };
}

export function subscribeTelemetry(fn: (t: ApiTelemetry) => void): () => void {
  listeners.add(fn);
  fn({ ...telemetry });
  return () => listeners.delete(fn);
}

function cgHeaders(): { base: string; headers: Record<string, string> } {
  const headers: Record<string, string> = { accept: "application/json" };
  if (keyCfg.mode === "pro" && keyCfg.apiKey) {
    headers["x-cg-pro-api-key"] = keyCfg.apiKey;
    return { base: "https://pro-api.coingecko.com/api/v3", headers };
  }
  if (keyCfg.mode === "demo" && keyCfg.apiKey) {
    headers["x-cg-demo-api-key"] = keyCfg.apiKey;
  }
  return { base: "https://api.coingecko.com/api/v3", headers };
}

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fetchJsonCached<T>(url: string, ttlMs: number, headers?: Record<string, string>): Promise<T> {
  const now = Date.now();
  const hit = CACHE.get(url);
  if (hit && now - hit.ts < hit.ttl) {
    telemetry.cacheHits += 1;
    listeners.forEach((fn) => fn({ ...telemetry }));
    return hit.data as T;
  }

  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: headers || { accept: "application/json" } });
      if (res.status === 429 || res.status >= 500) {
        lastErr = new Error(`HTTP ${res.status}`);
        await sleep(750 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as T;
      telemetry.liveCalls += 1;
      listeners.forEach((fn) => fn({ ...telemetry }));
      CACHE.set(url, { ts: Date.now(), ttl: ttlMs, data });
      return data;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      if (attempt < 2) await sleep(600 * (attempt + 1));
    }
  }
  throw lastErr ?? new Error("API fetch failed");
}

/** Canonical Solana SPL mints for top ecosystem coins so Solana RPC Safety Seals & Jupiter links work seamlessly */
export const CG_ID_TO_SOLANA_MINT: Record<string, string> = {
  solana: "So11111111111111111111111111111111111111112",
  "usd-coin": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  tether: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "jupiter-exchange-solana": "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
  "jito-staked-sol": "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
  msol: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So",
  raydium: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
  orca: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE",
  bonk: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
  dogwifcoin: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  "pyth-network": "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
  "jito-governance-token": "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL",
  popcat: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr",
  "pudgy-penguins": "2zMMhcVQEXDtdECLnfKXzg3Y6gX7v3a5t6J9W7Dpump",
  "render-token": "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof",
  helium: "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux",
  kamino: "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS",
};

export const SOLANA_MINT_TO_CG_META: Record<string, { id: string; symbol: string; name: string }> = {
  So11111111111111111111111111111111111111112: { id: "solana", symbol: "SOL", name: "Solana" },
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: { id: "usd-coin", symbol: "USDC", name: "USD Coin" },
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: { id: "tether", symbol: "USDT", name: "Tether USD" },
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: { id: "jupiter-exchange-solana", symbol: "JUP", name: "Jupiter" },
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: { id: "jito-staked-sol", symbol: "JITOSOL", name: "Jito Staked SOL" },
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: { id: "msol", symbol: "MSOL", name: "Marinade Staked SOL" },
  "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R": { id: "raydium", symbol: "RAY", name: "Raydium" },
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: { id: "orca", symbol: "ORCA", name: "Orca" },
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: { id: "bonk", symbol: "BONK", name: "Bonk" },
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: { id: "dogwifcoin", symbol: "WIF", name: "dogwifhat" },
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: { id: "pyth-network", symbol: "PYTH", name: "Pyth Network" },
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: { id: "jito-governance-token", symbol: "JTO", name: "Jito" },
  "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr": { id: "popcat", symbol: "POPCAT", name: "Popcat" },
  "2zMMhcVQEXDtdECLnfKXzg3Y6gX7v3a5t6J9W7Dpump": { id: "pudgy-penguins", symbol: "PENGU", name: "Pudgy Penguins" },
  rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof: { id: "render-token", symbol: "RENDER", name: "Render" },
  hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux: { id: "helium", symbol: "HNT", name: "Helium" },
  KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS: { id: "kamino", symbol: "KMNO", name: "Kamino" },
};

/** Fetch 36 live Solana Ecosystem tokens with real logos, market caps, volumes & 7d sparklines */
export async function fetchSolanaAlmanacCoins(): Promise<AlmanacCoin[]> {
  const { base, headers } = cgHeaders();
  const url = `${base}/coins/markets?vs_currency=usd&category=solana-ecosystem&order=volume_desc&per_page=36&page=1&sparkline=true&price_change_percentage=1h,24h,7d`;
  const raw = await fetchJsonCached<Array<Record<string, unknown>>>(url, 90_000, headers);
  return (raw || [])
    .map((c) => {
      const id = String(c.id || "");
      const spark = (((c.sparkline_in_7d as { price?: number[] }) || {}).price || []).filter((x) =>
        Number.isFinite(x) && x > 0,
      );
      return {
        id,
        symbol: String(c.symbol || "").toUpperCase(),
        name: String(c.name || ""),
        image: String(c.image || ""),
        priceUsd: num(c.current_price),
        marketCapUsd: num(c.market_cap),
        marketCapRank: c.market_cap_rank ? Number(c.market_cap_rank) : null,
        volume24hUsd: num(c.total_volume),
        change1hPct: num(c.price_change_percentage_1h_in_currency),
        change24hPct: num(c.price_change_percentage_24h_in_currency),
        change7dPct: num(c.price_change_percentage_7d_in_currency),
        sparkline7d: spark,
        mintAddress: CG_ID_TO_SOLANA_MINT[id] ?? null,
      };
    })
    .filter((c) => c.priceUsd > 0 && c.symbol.length > 0);
}

/** Fetch live historical price series for Time Machine (7d / 30d / 90d) via CoinGecko v3 */
export async function fetchCoinHistory(
  coinId: string,
  days: 7 | 30 | 90,
  fallbackSparkline?: number[],
): Promise<PricePoint[]> {
  try {
    const { base, headers } = cgHeaders();
    const url = `${base}/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=${days}`;
    const raw = await fetchJsonCached<{ prices?: [number, number][] }>(url, 180_000, headers);
    const pts = (raw?.prices || [])
      .map(([ts, price]) => ({ ts: Number(ts), price: Number(price) }))
      .filter((p) => Number.isFinite(p.price) && p.price > 0);
    if (pts.length >= 6) return pts;
  } catch {
    // Graceful fallback to live 7d sparkline from CoinGecko /coins/markets if rate-limited
  }

  if (fallbackSparkline && fallbackSparkline.length >= 6) {
    const now = Date.now();
    const spanMs = 7 * 24 * 3600 * 1000;
    const step = spanMs / Math.max(1, fallbackSparkline.length - 1);
    return fallbackSparkline.map((price, idx) => ({
      ts: Math.round(now - spanMs + idx * step),
      price,
    }));
  }
  return [];
}

/** Fetch live Solana DEX trending long-tail pools from CoinGecko Onchain (GeckoTerminal) */
export async function fetchTrendingSolanaPools(): Promise<TrendingDexPool[]> {
  try {
    const url = `${GT_BASE}/networks/solana/trending_pools?page=1&include=base_token,dex`;
    const raw = await fetchJsonCached<{
      data?: Array<{
        attributes?: Record<string, unknown>;
        relationships?: { base_token?: { data?: { id?: string } }; dex?: { data?: { id?: string } } };
      }>;
    }>(url, 60_000);
    const SAFE_BLOCK = /penis|p=nis|porn|fuck|nigg|shit|cum|cock|dick/i;
    return (raw?.data || [])
      .filter((item) => !SAFE_BLOCK.test(String(item.attributes?.name || "")))
      .slice(0, 10)
      .map((item) => {
      const a = item.attributes || {};
      const name = String(a.name || "TOKEN / SOL");
      const baseRel = item.relationships?.base_token?.data?.id || "";
      const baseMint = baseRel.replace(/^solana_/, "");
      const dexId = item.relationships?.dex?.data?.id || "raydium";
      const vol = (a.volume_usd as Record<string, unknown>) || {};
      const pc = (a.price_change_percentage as Record<string, unknown>) || {};
      const txs = ((a.transactions as Record<string, Record<string, unknown>>) || {}).h24 || {};
      return {
        poolAddress: String(a.address || ""),
        name,
        dexId,
        baseSymbol: name.split("/")[0]?.trim() || "SPL",
        baseMint,
        priceUsd: num(a.base_token_price_usd),
        reserveUsd: num(a.reserve_in_usd),
        volume24hUsd: num(vol.h24),
        change24hPct: num(pc.h24),
        buys24h: num(txs.buys),
        sells24h: num(txs.sells),
      };
    });
  } catch {
    return [];
  }
}

/** Batch fetch live prices + 24h changes for Solana Mainnet wallet pricing (100% CORS-open CoinGecko v3) */
export async function fetchWalletTokenPrices(
  mints: string[],
): Promise<Map<string, { priceUsd: number; change24hPct: number; symbol: string; name: string }>> {
  const out = new Map<string, { priceUsd: number; change24hPct: number; symbol: string; name: string }>();
  const unique = Array.from(new Set(mints.filter(Boolean)));
  if (unique.length === 0) return out;

  const { base, headers } = cgHeaders();
  const known = unique.filter((m) => Boolean(SOLANA_MINT_TO_CG_META[m]));
  if (known.length > 0) {
    try {
      const ids = Array.from(new Set(known.map((m) => SOLANA_MINT_TO_CG_META[m].id))).join(",");
      const url = `${base}/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`;
      const raw = await fetchJsonCached<Record<string, { usd?: number; usd_24h_change?: number }>>(url, 60_000, headers);
      for (const mint of known) {
        const meta = SOLANA_MINT_TO_CG_META[mint];
        const row = raw?.[meta.id];
        if (row && num(row.usd) > 0) {
          out.set(mint, {
            priceUsd: num(row.usd),
            change24hPct: num(row.usd_24h_change),
            symbol: meta.symbol,
            name: meta.name,
          });
        }
      }
    } catch {
      // Non-fatal
    }
  }
  return out;
}
