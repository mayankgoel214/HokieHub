import { ashlar } from "@/lib/ashlar";

/**
 * A listing's own stretch of Hokie Stone wall, standing in for a photo. Drawn on the server at a
 * fixed size and scaled with the box; `slice` keeps stones square-cornered at any aspect.
 */
export function AshlarCover({
  seed,
  width = 173,
  height = 168,
  scale = 1,
  className,
}: {
  seed: string;
  width?: number;
  height?: number;
  scale?: number;
  className?: string;
}) {
  const wall = ashlar(seed, width, height, scale);
  return (
    <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      <rect width={width} height={height} fill={wall.mortar} />
      {wall.stones.map((s, i) => (
        <g key={i}>
          <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={1.4 * scale} fill={s.fill} />
          {s.lit && (
            <path d={`M${s.x + 1.2} ${s.y + s.h - 1.4}V${s.y + 1.2}H${s.x + s.w - 1.4}`} stroke="#fff" strokeOpacity={0.32} fill="none" />
          )}
          {s.shaded && (
            <path d={`M${s.x + 2} ${s.y + s.h - 0.6}H${s.x + s.w - 0.6}V${s.y + 2}`} stroke="#5E4A46" strokeOpacity={0.14} fill="none" />
          )}
        </g>
      ))}
      <rect width={width} height={height} filter="url(#hh-grain)" opacity={0.55} />
    </svg>
  );
}

/** The grain filter every wall shares, defined once in the layout. */
export function AshlarDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <filter id="hh-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves={2} seed={3} stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .16  0 0 0 0 .15  0 0 0 .55 -.18" />
        </filter>
      </defs>
    </svg>
  );
}
