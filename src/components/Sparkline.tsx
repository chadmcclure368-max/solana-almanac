import React, { useId } from "react";

interface Props {
  data: number[];
  positive: boolean;
  height?: number;
  strokeWidth?: number;
}

export const Sparkline: React.FC<Props> = ({ data, positive, height = 56, strokeWidth = 2 }) => {
  const gradId = useId();
  if (!data || data.length < 3) {
    return <div style={{ height, display: "grid", placeItems: "center", fontSize: 11, color: "var(--muted)" }}>—</div>;
  }

  // Downsample gently if > 60 points for silky smooth SVG curves
  const step = Math.max(1, Math.floor(data.length / 56));
  const pts = data.filter((_, i) => i % step === 0 || i === data.length - 1);

  const W = 260;
  const H = height;
  const padY = 5;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = Math.max(max - min, max * 0.002, 1e-12);

  const coords = pts.map((v, i) => {
    const x = (i / Math.max(1, pts.length - 1)) * W;
    const y = padY + (H - padY * 2) - ((v - min) / span) * (H - padY * 2);
    return { x, y };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${W},${H} L0,${H} Z`;
  const stroke = positive ? "var(--emerald)" : "var(--vermilion)";

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ display: "block", width: "100%", height }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={linePath} fill="none" stroke={stroke} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
