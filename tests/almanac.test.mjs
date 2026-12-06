import test from "node:test";
import assert from "node:assert/strict";

// Mirror exact pure formulas from src/lib/almanacMath.ts for zero-dependency Node verification
function simulateTimeMachine(series, budgetUsd, dcaSlices = 8) {
  const clean = [...series].filter((p) => Number.isFinite(p.price) && p.price > 0).sort((a, b) => a.ts - b.ts);
  const startPrice = clean[0].price;
  const endPrice = clean[clean.length - 1].price;
  const lumpUnits = budgetUsd / startPrice;
  const slices = Math.min(Math.max(2, Math.round(dcaSlices)), clean.length);
  const buyIndices = new Set();
  for (let k = 0; k < slices; k++) buyIndices.add(Math.floor((k * (clean.length - 1)) / slices));
  const perSlice = budgetUsd / buyIndices.size;

  let dcaUnits = 0;
  let peak = 0;
  let maxDd = 0;
  for (let i = 0; i < clean.length; i++) {
    const p = clean[i].price;
    if (buyIndices.has(i)) dcaUnits += perSlice / p;
    const lumpVal = lumpUnits * p;
    if (lumpVal > peak) peak = lumpVal;
    const dd = peak > 0 ? ((peak - lumpVal) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
  }
  return {
    lumpSumEndUsd: Number((lumpUnits * endPrice).toFixed(2)),
    dcaEndUsd: Number((dcaUnits * endPrice).toFixed(2)),
    maxDrawdownPct: Number(maxDd.toFixed(1)),
  };
}

function classifyWallet(holdings) {
  const total = holdings.reduce((s, h) => s + h.valueUsd, 0);
  const stablePct = (holdings.filter((h) => h.isStable).reduce((s, h) => s + h.valueUsd, 0) / total) * 100;
  const solPct = (holdings.filter((h) => h.isCoreSol).reduce((s, h) => s + h.valueUsd, 0) / total) * 100;
  const longTailPct = Math.max(0, 100 - stablePct - solPct);
  if (stablePct >= 70) return "The Sovereign Vault";
  if (solPct >= 65) return "Solana Core Believer";
  if (longTailPct >= 55) return "Long-Tail Collector";
  return "Balanced Explorer";
}

test("DCA strictly outperforms Lump Sum on a U-shaped dip-and-recovery trajectory", () => {
  const uCurve = [100, 80, 60, 50, 50, 65, 85, 100].map((price, idx) => ({ ts: idx * 86400_000, price }));
  const res = simulateTimeMachine(uCurve, 1000, 8);
  assert.equal(res.lumpSumEndUsd, 1000);
  assert.ok(res.dcaEndUsd > 1350, `Expected DCA > $1350 on dip recovery, got ${res.dcaEndUsd}`);
  assert.equal(res.maxDrawdownPct, 50);
});

test("Lump Sum strictly outperforms DCA in a monotonic bull trend", () => {
  const upCurve = [10, 12, 14, 16, 18, 20, 22, 24].map((price, idx) => ({ ts: idx * 86400_000, price }));
  const res = simulateTimeMachine(upCurve, 1000, 8);
  assert.equal(res.lumpSumEndUsd, 2400);
  assert.ok(res.lumpSumEndUsd > res.dcaEndUsd, "Lump Sum should beat DCA in strict uptrend");
  assert.equal(res.maxDrawdownPct, 0);
});

test("Wallet Archetype classification separates Sovereign Vault, Core Believer, Long-Tail & Balanced", () => {
  assert.equal(
    classifyWallet([
      { valueUsd: 8000, isStable: true, isCoreSol: false },
      { valueUsd: 2000, isStable: false, isCoreSol: true },
    ]),
    "The Sovereign Vault",
  );
  assert.equal(
    classifyWallet([
      { valueUsd: 7000, isStable: false, isCoreSol: true },
      { valueUsd: 3000, isStable: false, isCoreSol: false },
    ]),
    "Solana Core Believer",
  );
  assert.equal(
    classifyWallet([
      { valueUsd: 6500, isStable: false, isCoreSol: false },
      { valueUsd: 3500, isStable: true, isCoreSol: false },
    ]),
    "Long-Tail Collector",
  );
  assert.equal(
    classifyWallet([
      { valueUsd: 4000, isStable: true, isCoreSol: false },
      { valueUsd: 3000, isStable: false, isCoreSol: true },
      { valueUsd: 3000, isStable: false, isCoreSol: false },
    ]),
    "Balanced Explorer",
  );
});
