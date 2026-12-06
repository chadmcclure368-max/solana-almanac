/**
 * Solana Almanac — Pure Consumer Analytics, Time Machine DCA Math & Wallet Story Engine.
 * Zero UI dependencies so Node unit tests verify every formula deterministically.
 */

export interface PricePoint {
  ts: number; // unix ms
  price: number;
}

export interface TimeMachineCurvePoint {
  ts: number;
  price: number;
  lumpSumUsd: number;
  dcaUsd: number;
  investedDcaUsd: number;
}

export interface TimeMachineResult {
  budgetUsd: number;
  startPrice: number;
  endPrice: number;
  lumpSumEndUsd: number;
  lumpSumReturnPct: number;
  dcaEndUsd: number;
  dcaReturnPct: number;
  dcaAvgCost: number;
  dcaBeatLumpSum: boolean;
  peakLumpSumUsd: number;
  maxDrawdownPct: number;
  rideLabel: "Smooth Sailing" | "Brisk Swell" | "White-Knuckle Ride" | "Extreme Rollercoaster";
  curve: TimeMachineCurvePoint[];
}

export function simulateTimeMachine(
  series: PricePoint[],
  budgetUsd: number,
  dcaSlices = 8,
): TimeMachineResult {
  const clean = [...series]
    .filter((p) => Number.isFinite(p.price) && p.price > 0)
    .sort((a, b) => a.ts - b.ts);

  const safeBudget = Math.max(10, Number(budgetUsd) || 100);
  if (clean.length < 2) {
    return {
      budgetUsd: safeBudget,
      startPrice: 0,
      endPrice: 0,
      lumpSumEndUsd: safeBudget,
      lumpSumReturnPct: 0,
      dcaEndUsd: safeBudget,
      dcaReturnPct: 0,
      dcaAvgCost: 0,
      dcaBeatLumpSum: false,
      peakLumpSumUsd: safeBudget,
      maxDrawdownPct: 0,
      rideLabel: "Smooth Sailing",
      curve: [],
    };
  }

  const startPrice = clean[0].price;
  const endPrice = clean[clean.length - 1].price;
  const lumpUnits = safeBudget / startPrice;

  // Evenly schedule N equal DCA purchases across the horizon (including t=0 and before end)
  const slices = Math.min(Math.max(2, Math.round(dcaSlices)), clean.length);
  const buyIndices = new Set<number>();
  for (let k = 0; k < slices; k++) {
    const idx = Math.floor((k * (clean.length - 1)) / slices);
    buyIndices.add(idx);
  }
  const perSliceUsd = safeBudget / buyIndices.size;

  let dcaUnits = 0;
  let investedDca = 0;
  let peakLump = 0;
  let maxDd = 0;
  const curve: TimeMachineCurvePoint[] = [];

  for (let i = 0; i < clean.length; i++) {
    const pt = clean[i];
    if (buyIndices.has(i)) {
      dcaUnits += perSliceUsd / pt.price;
      investedDca += perSliceUsd;
    }
    const lumpVal = lumpUnits * pt.price;
    const dcaVal = dcaUnits * pt.price + Math.max(0, safeBudget - investedDca);
    if (lumpVal > peakLump) peakLump = lumpVal;
    const dd = peakLump > 0 ? ((peakLump - lumpVal) / peakLump) * 100 : 0;
    if (dd > maxDd) maxDd = dd;

    curve.push({
      ts: pt.ts,
      price: pt.price,
      lumpSumUsd: Number(lumpVal.toFixed(2)),
      dcaUsd: Number(dcaVal.toFixed(2)),
      investedDcaUsd: Number(investedDca.toFixed(2)),
    });
  }

  const lumpSumEndUsd = Number((lumpUnits * endPrice).toFixed(2));
  const lumpSumReturnPct = Number((((lumpSumEndUsd - safeBudget) / safeBudget) * 100).toFixed(2));
  const dcaEndUsd = Number((dcaUnits * endPrice).toFixed(2));
  const dcaReturnPct = Number((((dcaEndUsd - safeBudget) / safeBudget) * 100).toFixed(2));
  const dcaAvgCost = dcaUnits > 0 ? safeBudget / dcaUnits : startPrice;

  const rideLabel: TimeMachineResult["rideLabel"] =
    maxDd < 8
      ? "Smooth Sailing"
      : maxDd < 18
      ? "Brisk Swell"
      : maxDd < 32
      ? "White-Knuckle Ride"
      : "Extreme Rollercoaster";

  return {
    budgetUsd: safeBudget,
    startPrice,
    endPrice,
    lumpSumEndUsd,
    lumpSumReturnPct,
    dcaEndUsd,
    dcaReturnPct,
    dcaAvgCost,
    dcaBeatLumpSum: dcaEndUsd > lumpSumEndUsd,
    peakLumpSumUsd: Number(peakLump.toFixed(2)),
    maxDrawdownPct: Number(maxDd.toFixed(1)),
    rideLabel,
    curve,
  };
}

export interface TokenMoodBadge {
  label: string;
  tone: "emerald" | "iris" | "amber" | "vermilion";
  summary: string;
}

export function classifyTokenMood(
  symbol: string,
  change24hPct: number,
  change7dPct: number,
  volume24hUsd: number,
  marketCapUsd: number,
): TokenMoodBadge {
  const turnover = marketCapUsd > 0 ? volume24hUsd / marketCapUsd : 0;
  if (change24hPct >= 12 && turnover >= 0.08) {
    return {
      label: "Breakout Wave",
      tone: "emerald",
      summary: `${symbol} is surging +${change24hPct.toFixed(1)}% in 24h backed by active turnover (${(turnover * 100).toFixed(0)}% of market cap traded today).`,
    };
  }
  if (change24hPct >= 3 && change7dPct >= 0) {
    return {
      label: "Steady Climb",
      tone: "emerald",
      summary: `${symbol} is advancing +${change24hPct.toFixed(1)}% today with constructive 7-day follow-through (+${change7dPct.toFixed(1)}%).`,
    };
  }
  if (change24hPct <= -10) {
    return {
      label: "Sharp Pullback",
      tone: "vermilion",
      summary: `${symbol} has cooled ${change24hPct.toFixed(1)}% over the past 24 hours — expect wider swings before momentum stabilizes.`,
    };
  }
  if (turnover >= 0.25) {
    return {
      label: "High Turnover",
      tone: "iris",
      summary: `${symbol} is changing hands rapidly (${(turnover * 100).toFixed(0)}% daily turnover), signaling intense short-term trader attention.`,
    };
  }
  if (change24hPct < -2) {
    return {
      label: "Cool-Off",
      tone: "amber",
      summary: `${symbol} is pausing ${change24hPct.toFixed(1)}% today as the broader Solana long-tail digests recent moves.`,
    };
  }
  return {
    label: "Calm Drift",
    tone: "iris",
    summary: `${symbol} is trading within a calm range (${change24hPct >= 0 ? "+" : ""}${change24hPct.toFixed(1)}% 24h) with steady Solana spot liquidity.`,
  };
}

export interface PoolDepthGrade {
  label: "Deep Pool" | "Moderate Depth" | "Thin — Small Clips Only";
  tone: "emerald" | "amber" | "vermilion";
}

export function gradePoolDepth(reserveUsd: number): PoolDepthGrade {
  if (reserveUsd >= 500_000) return { label: "Deep Pool", tone: "emerald" };
  if (reserveUsd >= 75_000) return { label: "Moderate Depth", tone: "amber" };
  return { label: "Thin — Small Clips Only", tone: "vermilion" };
}

export interface WalletHoldingStory {
  symbol: string;
  name: string;
  mint: string;
  balance: number;
  priceUsd: number;
  valueUsd: number;
  change24hPct: number;
  isStable: boolean;
  isCoreSol: boolean;
}

export interface WalletStorySummary {
  totalNavUsd: number;
  pnl24hUsd: number;
  pnl24hPct: number;
  stablePct: number;
  solCorePct: number;
  longTailPct: number;
  diversificationScore: number; // 0..100 (100 = well diversified)
  archetype: string;
  tagline: string;
  digest: string;
}

export function classifyWalletArchetype(holdings: WalletHoldingStory[]): WalletStorySummary {
  const totalNavUsd = holdings.reduce((s, h) => s + Math.max(0, h.valueUsd), 0);
  if (totalNavUsd <= 0) {
    return {
      totalNavUsd: 0,
      pnl24hUsd: 0,
      pnl24hPct: 0,
      stablePct: 0,
      solCorePct: 0,
      longTailPct: 0,
      diversificationScore: 0,
      archetype: "Fresh Canvas",
      tagline: "Ready for your first Solana long-tail position.",
      digest: "No tracked SOL or SPL balances above $0.01 were found on this address yet.",
    };
  }

  let stableUsd = 0;
  let solCoreUsd = 0;
  let longTailUsd = 0;
  let pnl24hUsd = 0;
  let hhi = 0;

  for (const h of holdings) {
    const w = h.valueUsd / totalNavUsd;
    hhi += w * w;
    if (h.isStable) stableUsd += h.valueUsd;
    else if (h.isCoreSol) solCoreUsd += h.valueUsd;
    else longTailUsd += h.valueUsd;
    // Approximate yesterday's value = today / (1 + r)
    const r = (h.change24hPct || 0) / 100;
    const prev = r > -0.95 ? h.valueUsd / (1 + r) : h.valueUsd;
    pnl24hUsd += h.valueUsd - prev;
  }

  const stablePct = Number(((stableUsd / totalNavUsd) * 100).toFixed(1));
  const solCorePct = Number(((solCoreUsd / totalNavUsd) * 100).toFixed(1));
  const longTailPct = Number(Math.max(0, 100 - stablePct - solCorePct).toFixed(1));
  const pnl24hPct = Number(((pnl24hUsd / Math.max(totalNavUsd - pnl24hUsd, 1)) * 100).toFixed(2));
  const diversificationScore = Math.round(Math.max(0, Math.min(100, (1 - hhi) * 125)));

  const top = [...holdings].sort((a, b) => b.valueUsd - a.valueUsd)[0];
  const topPct = top ? ((top.valueUsd / totalNavUsd) * 100).toFixed(0) : "0";

  let archetype = "Balanced Explorer";
  let tagline = "Blending Solana core conviction with curated long-tail upside.";
  if (stablePct >= 70) {
    archetype = "The Sovereign Vault";
    tagline = "Dry powder parked in dollar stables, patient for asymmetric entries.";
  } else if (solCorePct >= 65) {
    archetype = "Solana Core Believer";
    tagline = "Anchored in native SOL & liquid-staked SOL for clean beta.";
  } else if (longTailPct >= 55) {
    archetype = "Long-Tail Collector";
    tagline = "Seeking high-velocity alpha across Solana ecosystem & meme assets.";
  }

  const moveStr =
    pnl24hUsd >= 0
      ? `up +$${Math.abs(pnl24hUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })} (+${pnl24hPct}%)`
      : `down -$${Math.abs(pnl24hUsd).toLocaleString(undefined, { maximumFractionDigits: 2 })} (${pnl24hPct}%)`;

  const digest = `${top?.symbol ?? "Primary asset"} leads at ${topPct}% of your portfolio across ${holdings.length} live on-chain assets. Your holdings are ${moveStr} over the last 24 hours, with a ${stablePct}% stablecoin cushion.`;

  return {
    totalNavUsd: Number(totalNavUsd.toFixed(2)),
    pnl24hUsd: Number(pnl24hUsd.toFixed(2)),
    pnl24hPct,
    stablePct,
    solCorePct,
    longTailPct,
    diversificationScore,
    archetype,
    tagline,
    digest,
  };
}
