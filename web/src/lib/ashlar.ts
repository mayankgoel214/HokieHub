// Ashlar: dressed stone laid in courses, the way Hokie Stone walls are built on campus.
// Every listing gets its own wall, drawn from its id, so a listing without a photo is still
// recognisable at a glance and the same listing always looks the same.

export type Block = { x: number; y: number; w: number; h: number; tone: Tone };
export type Tone = "light" | "mid" | "pink" | "dark";

/** mulberry32: tiny, fast, good enough for pictures. Seeded from a string hash. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Courses of varying height; within a course, blocks of varying width that always end flush
 * with the wall's edge. A mortar gap separates every block. Tones lean light, with the odd pink
 * and dark stone, which is what the real walls look like.
 */
export function ashlar(seed: string, width: number, height: number, gap = 3): Block[] {
  const rand = seededRandom(seed);
  const blocks: Block[] = [];
  let y = 0;
  while (y < height) {
    let h = Math.round(height * (0.14 + rand() * 0.16));
    if (height - (y + h) < height * 0.1) h = height - y; // no sliver course at the bottom
    let x = 0;
    while (x < width) {
      let w = Math.round(width * (0.18 + rand() * 0.34));
      if (width - (x + w) < width * 0.12) w = width - x; // no sliver block at the edge
      blocks.push({ x, y, w: Math.max(w - gap, 1), h: Math.max(h - gap, 1), tone: pickTone(rand()) });
      x += w;
    }
    y += h;
  }
  return blocks;
}

function pickTone(r: number): Tone {
  if (r < 0.5) return "light";
  if (r < 0.8) return "mid";
  if (r < 0.93) return "pink";
  return "dark";
}
