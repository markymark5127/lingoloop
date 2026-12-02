"use client";
import { moraPitch } from "@/lib/pitch";

/**
 * A pitch contour: dots high/low over each mora, plus the following particle (hollow). `active`
 * lights up the mora being spoken (driven by audio playback progress).
 */
export function PitchContour({ morae, pattern, size = "md", active }: { morae: string[]; pattern: number[]; size?: "sm" | "md" | "lg"; active?: number | null }) {
  const step = size === "lg" ? 44 : size === "sm" ? 26 : 34;
  const hi = size === "sm" ? 9 : 12;
  const lo = size === "lg" ? 46 : size === "sm" ? 28 : 38;
  const r = size === "sm" ? 4.5 : 6;
  const w = step * pattern.length;
  const pts = pattern.map((h, i) => [step / 2 + i * step, h ? hi : lo] as const);
  const labels = [...morae, "が"];
  const label = size === "sm" ? 12 : 15;
  return (
    <svg viewBox={`0 0 ${w} ${lo + label + 15}`} width={w} height={lo + label + 15} role="img" aria-label={pattern.map((h) => (h ? "H" : "L")).join("")} className="mx-auto block">
      <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth={size === "sm" ? 2.5 : 3} strokeLinejoin="round" className="text-accent-2" />
      {pts.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={active === i ? r + 2.5 : r}
          className={`transition-all duration-100 ${i === pts.length - 1 ? "fill-bg stroke-accent-2" : active === i ? "fill-accent stroke-accent" : "fill-accent-2"}`}
          strokeWidth={3}
        />
      ))}
      {labels.map((m, i) => (
        <text key={i} x={step / 2 + i * step} y={lo + label + 9} textAnchor="middle" fontSize={label} className={`fill-current font-semibold ${i === labels.length - 1 ? "opacity-50" : active === i ? "fill-accent" : ""}`}>
          {m}
        </text>
      ))}
    </svg>
  );
}

/**
 * Kana with pitch marks, the notation used by dictionaries like OJAD: a line over high morae and a
 * tick where the pitch drops. Used above words in captions when pitch display is on.
 */
export function PitchKana({ reading, accent, className = "" }: { reading: string; accent: number; className?: string }) {
  const marks = moraPitch(reading, accent);
  return (
    <span className={`inline-flex ${className}`} aria-label={marks.map((m) => `${m.mora}${m.high ? "↑" : "↓"}`).join("")}>
      {marks.map((m, i) => (
        <span key={i} className={`border-t-2 ${m.high ? "border-current" : "border-transparent"} ${m.drop ? "border-r-2 border-r-current" : ""} px-[0.5px] leading-tight`}>
          {m.mora}
        </span>
      ))}
    </span>
  );
}
