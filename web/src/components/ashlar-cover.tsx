import { ashlar, type Tone } from "@/lib/ashlar";

const FILL: Record<Tone, string> = {
  light: "var(--color-stone-200)",
  mid: "var(--color-stone-300)",
  pink: "var(--color-stone-pink)",
  dark: "var(--color-stone-500)",
};

/** A listing's own stretch of Hokie Stone wall, stood in for a photo. */
export function AshlarCover({ seed, width = 173, height = 216, className }: { seed: string; width?: number; height?: number; className?: string }) {
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width={width} height={height} fill="var(--color-stone-50)" />
      {ashlar(seed, width, height).map((b, i) => (
        <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} rx={2} fill={FILL[b.tone]} />
      ))}
    </svg>
  );
}
