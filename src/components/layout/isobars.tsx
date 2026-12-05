import { cn } from "@/lib/utils";

/**
 * Weather-map isobars: the pressure lines around a storm system, drawn once
 * as a quiet texture on the brand blue. They give the frosted sign-in card
 * something to blur, and tie the first screen to what the app is about.
 */
const CX = 640;
const CY = 140;
const POINTS = 96;

function ring(k: number): string {
  const r = 38 * Math.pow(k, 1.3);
  let d = "";
  for (let i = 0; i <= POINTS; i++) {
    const t = (i / POINTS) * Math.PI * 2;
    const wobble = 1 + 0.06 * Math.sin(2 * t + k * 0.7) + 0.035 * Math.sin(5 * t + k * 1.3);
    const x = CX + r * wobble * Math.cos(t);
    const y = CY + r * wobble * 0.86 * Math.sin(t);
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return `${d}Z`;
}

const RINGS = Array.from({ length: 15 }, (_, i) => ({ d: ring(i + 1), bold: (i + 1) % 4 === 0 }));

export function Isobars({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 800 1000"
      preserveAspectRatio="xMidYMin slice"
      className={cn("pointer-events-none", className)}
    >
      <g fill="none" stroke="#fff" strokeLinejoin="round">
        {RINGS.map((r) => (
          <path
            key={r.d}
            d={r.d}
            strokeOpacity={r.bold ? 0.24 : 0.13}
            strokeWidth={r.bold ? 1.75 : 1.1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </g>
    </svg>
  );
}
