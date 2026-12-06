/**
 * Direct Solana Mainnet RPC Client — CORS-open, 8-account chunked ATA queries,
 * on-chain Safety Seal verification (mintAuthority & freezeAuthority), and Phantom/Solflare connect.
 */
import { Connection, LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";

export const DEFAULT_SOLANA_RPC =
  (import.meta.env?.VITE_SOLANA_RPC_URL as string) || "https://solana-rpc.publicnode.com";

export interface TrackedSplAsset {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  isStable: boolean;
  isCoreSol: boolean;
}

export const TRACKED_SOLANA_ASSETS: TrackedSplAsset[] = [
  { symbol: "USDC", name: "USD Coin", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6, isStable: true, isCoreSol: false },
  { symbol: "USDT", name: "Tether USD", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", decimals: 6, isStable: true, isCoreSol: false },
  { symbol: "JITOSOL", name: "Jito Staked SOL", mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn", decimals: 9, isStable: false, isCoreSol: true },
  { symbol: "MSOL", name: "Marinade Staked SOL", mint: "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So", decimals: 9, isStable: false, isCoreSol: true },
  { symbol: "JUP", name: "Jupiter", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "RAY", name: "Raydium", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "ORCA", name: "Orca", mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "BONK", name: "Bonk", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", decimals: 5, isStable: false, isCoreSol: false },
  { symbol: "WIF", name: "dogwifhat", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "PYTH", name: "Pyth Network", mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "JTO", name: "Jito", mint: "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", decimals: 9, isStable: false, isCoreSol: false },
  { symbol: "POPCAT", name: "Popcat", mint: "7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr", decimals: 9, isStable: false, isCoreSol: false },
  { symbol: "PENGU", name: "Pudgy Penguins", mint: "2zMMhcVQEXDtdECLnfKXzg3Y6gX7v3a5t6J9W7Dpump", decimals: 6, isStable: false, isCoreSol: false },
  { symbol: "RENDER", name: "Render", mint: "rndrizKT3MK1iimdxRdWabcF7Zg7AR5T4nud4EkHBof", decimals: 8, isStable: false, isCoreSol: false },
  { symbol: "HNT", name: "Helium", mint: "hntyVP6YFm1Hg25TN9WGLqM12b8TQmcknKrdu1oxWux", decimals: 8, isStable: false, isCoreSol: false },
  { symbol: "KMNO", name: "Kamino", mint: "KMNo3nJsBXfcpJTVhZcXLW7RmTwTt4GVFE7suUBo9sS", decimals: 6, isStable: false, isCoreSol: false },
];

export interface OnChainSafetySeal {
  mint: string;
  fixedSupply: boolean | null;
  unfreezable: boolean | null;
  rpcSlot: number | null;
}

export async function fetchMainnetSlot(rpcUrl = DEFAULT_SOLANA_RPC): Promise<number | null> {
  try {
    const conn = new Connection(rpcUrl, "confirmed");
    return await conn.getSlot();
  } catch {
    return null;
  }
}

export async function verifyTokenSafetySeal(
  mintStr: string,
  rpcUrl = DEFAULT_SOLANA_RPC,
): Promise<OnChainSafetySeal> {
  if (mintStr === "So11111111111111111111111111111111111111112") {
    const slot = await fetchMainnetSlot(rpcUrl);
    return { mint: mintStr, fixedSupply: true, unfreezable: true, rpcSlot: slot };
  }
  try {
    const conn = new Connection(rpcUrl, "confirmed");
    const res = await conn.getParsedAccountInfo(new PublicKey(mintStr), "confirmed");
    const info = (res.value?.data as { parsed?: { info?: Record<string, unknown> } })?.parsed?.info;
    if (!info) return { mint: mintStr, fixedSupply: null, unfreezable: null, rpcSlot: res.context.slot };
    return {
      mint: mintStr,
      fixedSupply: info.mintAuthority === null || info.mintAuthority === undefined,
      unfreezable: info.freezeAuthority === null || info.freezeAuthority === undefined,
      rpcSlot: res.context.slot,
    };
  } catch {
    return { mint: mintStr, fixedSupply: null, unfreezable: null, rpcSlot: null };
  }
}

export interface WalletRawBalance {
  symbol: string;
  name: string;
  mint: string;
  balance: number;
  isStable: boolean;
  isCoreSol: boolean;
}

export async function fetchSolanaWalletHoldings(
  ownerAddr: string,
  rpcUrl = DEFAULT_SOLANA_RPC,
): Promise<{ slot: number; balances: WalletRawBalance[] }> {
  const owner = new PublicKey(ownerAddr.trim());
  const conn = new Connection(rpcUrl, "confirmed");
  const solRes = await conn.getBalanceAndContext(owner, "confirmed");
  const slot = solRes.context.slot;
  const out: WalletRawBalance[] = [];

  const solUi = solRes.value / LAMPORTS_PER_SOL;
  if (solUi > 1e-6) {
    out.push({
      symbol: "SOL",
      name: "Solana",
      mint: "So11111111111111111111111111111111111111112",
      balance: solUi,
      isStable: false,
      isCoreSol: true,
    });
  }

  // Deterministic SPL ATA lookup in 8-account batches (complies with publicnode <=10 limit!)
  const atas = TRACKED_SOLANA_ASSETS.map((a) => ({
    asset: a,
    ata: getAssociatedTokenAddressSync(new PublicKey(a.mint), owner, true),
  }));

  for (let i = 0; i < atas.length; i += 8) {
    const slice = atas.slice(i, i + 8);
    try {
      const accounts = await conn.getMultipleParsedAccounts(
        slice.map((s) => s.ata),
        { commitment: "confirmed" },
      );
      accounts.value.forEach((acc, idx) => {
        if (!acc) return;
        const parsed = (acc.data as { parsed?: { info?: { tokenAmount?: { uiAmount?: number } } } })?.parsed;
        const amt = Number(parsed?.info?.tokenAmount?.uiAmount ?? 0);
        if (amt > 1e-6) {
          const a = slice[idx].asset;
          out.push({
            symbol: a.symbol,
            name: a.name,
            mint: a.mint,
            balance: amt,
            isStable: a.isStable,
            isCoreSol: a.isCoreSol,
          });
        }
      });
    } catch {
      // Non-fatal chunk
    }
    if (i + 8 < atas.length) await new Promise((r) => setTimeout(r, 120));
  }

  return { slot, balances: out };
}

export async function connectInjectedSolanaWallet(): Promise<string | null> {
  const w = window as unknown as {
    solana?: { connect: () => Promise<{ publicKey: { toString: () => string } }> };
    phantom?: { solana?: { connect: () => Promise<{ publicKey: { toString: () => string } }> } };
  };
  const provider = w.phantom?.solana || w.solana;
  if (!provider) return null;
  const resp = await provider.connect();
  return resp.publicKey.toString();
}
