/**
 * Automated Headless Chromium Visual QA, 5 HD Screenshots (4 Desktop 1440x900 + 1 Mobile 390x844)
 * & Full Interactive Walkthrough Video Recorder for Solana Almanac.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.PREVIEW_URL || "http://127.0.0.1:4173/solana-almanac/";
const SHOT_DIR = path.resolve("docs/screenshots");
const VID_DIR = path.resolve("tmp/demo_video");
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(VID_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: VID_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  console.log("[QA] Opening", URL);
  await page.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await page.waitForTimeout(5500);

  // Screenshot 1: Tab 1 — The Morning Brief (Warm Editorial Paper)
  await page.screenshot({ path: path.join(SHOT_DIR, "01-morning-brief.png"), fullPage: false });
  console.log("[QA] Captured 01-morning-brief.png");

  // Scroll gently for walkthrough video
  await page.mouse.wheel(0, 340);
  await page.waitForTimeout(1600);
  await page.mouse.wheel(0, -340);
  await page.waitForTimeout(800);

  // Tab 2: Time Machine & DCA
  await page.getByRole("button", { name: /2\. Time Machine/i }).click();
  await page.waitForTimeout(4500);
  await page.getByRole("button", { name: "$500", exact: true }).click().catch(() => {});
  await page.waitForTimeout(1400);
  await page.screenshot({ path: path.join(SHOT_DIR, "02-time-machine.png"), fullPage: false });
  console.log("[QA] Captured 02-time-machine.png");

  // Tab 3: My Solana Story (Live Mainnet Wallet Portrait)
  await page.getByRole("button", { name: /3\. My Solana Story/i }).click();
  await page.waitForTimeout(6000);
  await page.screenshot({ path: path.join(SHOT_DIR, "03-wallet-story.png"), fullPage: false });
  console.log("[QA] Captured 03-wallet-story.png");

  // Tab 4: Higher or Lower Game (Play 1 real round so reveal state is captured!)
  await page.getByRole("button", { name: /4\. Higher or Lower/i }).click();
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "Lower ↓", exact: true }).click().catch(() => {});
  await page.waitForTimeout(2000);
  await page.screenshot({ path: path.join(SHOT_DIR, "04-higher-lower.png"), fullPage: false });
  console.log("[QA] Captured 04-higher-lower.png");

  // Close desktop video cleanly
  const video = page.video();
  await context.close();
  if (video) {
    const rawPath = await video.path();
    const outPath = path.join(VID_DIR, "solana_almanac_demo.webm");
    fs.copyFileSync(rawPath, outPath);
    const stat = fs.statSync(outPath);
    console.log(`[VIDEO] Saved ${outPath} (${stat.size} bytes)`);
  }

  // Mobile 390x844 QA pass (zero horizontal overflow check!)
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await mobPage.waitForTimeout(4500);
  const overflowPx = await mobPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await mobPage.screenshot({ path: path.join(SHOT_DIR, "05-mobile-brief.png"), fullPage: false });
  console.log(`[QA] Captured 05-mobile-brief.png | mobile_overflow_px=${overflowPx}`);
  await mobCtx.close();

  await browser.close();
  console.log(`[QA] Console errors (${consoleErrors.length}):`, consoleErrors);
})();
