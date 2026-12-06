/**
 * Generates crisp 1200x675 Swiss-Editorial archival paper PNG share cards via HTML5 Canvas.
 * Zero external image dependencies — works 100% offline/client-side with zero CORS taint.
 */

export interface ShareCardPayload {
  kicker: string;
  headline: string;
  subline: string;
  bigMetricLabel: string;
  bigMetricValue: string;
  bigMetricPositive: boolean;
  rows: Array<{ label: string; value: string }>;
  footerLeft: string;
  footerRight: string;
}

export function downloadEditorialShareCard(payload: ShareCardPayload, filename: string) {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Archival warm paper backdrop
  ctx.fillStyle = "#F6F3EC";
  ctx.fillRect(0, 0, W, H);

  // Outer editorial border frame
  ctx.strokeStyle = "#17211C";
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, W - 72, H - 72);

  // Inner subtle hairline frame
  ctx.strokeStyle = "#DCD5C7";
  ctx.lineWidth = 1;
  ctx.strokeRect(46, 46, W - 92, H - 92);

  // Top Masthead Kicker
  ctx.fillStyle = "#6F7A72";
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.kicker.toUpperCase(), 76, 94);

  ctx.textAlign = "right";
  ctx.fillText("SOLANA ALMANAC · DAILY LONG-TAIL EDITION", W - 76, 94);
  ctx.textAlign = "left";

  // Double rule under masthead
  ctx.strokeStyle = "#17211C";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, 112);
  ctx.lineTo(W - 76, 112);
  ctx.stroke();

  // Headline
  ctx.fillStyle = "#17211C";
  ctx.font = '400 56px Georgia, "Times New Roman", serif';
  ctx.fillText(payload.headline, 76, 184);

  // Subline
  ctx.fillStyle = "#46524B";
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.subline.slice(0, 88), 76, 224);

  // Hero metric pill box
  ctx.fillStyle = "#FDFBF7";
  ctx.strokeStyle = "#E2DCD0";
  ctx.lineWidth = 1.5;
  ctx.fillRect(76, 258, 460, 170);
  ctx.strokeRect(76, 258, 460, 170);

  ctx.fillStyle = "#6F7A72";
  ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.bigMetricLabel.toUpperCase(), 102, 302);

  ctx.fillStyle = payload.bigMetricPositive ? "#0B7A4B" : "#C94A2A";
  ctx.font = '700 60px "JetBrains Mono", monospace';
  ctx.fillText(payload.bigMetricValue, 102, 384);

  // Right-hand structured receipt rows
  const rx = 576;
  const rw = W - 76 - rx;
  let ry = 286;
  payload.rows.slice(0, 5).forEach((row) => {
    ctx.fillStyle = "#6F7A72";
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(row.label, rx, ry);

    ctx.fillStyle = "#17211C";
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.fillText(row.value, rx + rw, ry);

    ctx.strokeStyle = "#E2DCD0";
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(rx, ry + 14);
    ctx.lineTo(rx + rw, ry + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ry += 50;
  });

  // Footer attribution strip
  ctx.strokeStyle = "#E2DCD0";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(76, H - 102);
  ctx.lineTo(W - 76, H - 102);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#0B7A4B";
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(payload.footerLeft, 76, H - 68);

  ctx.textAlign = "right";
  ctx.fillStyle = "#6F7A72";
  ctx.font = '500 16px "JetBrains Mono", monospace';
  ctx.fillText(payload.footerRight, W - 76, H - 68);

  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
