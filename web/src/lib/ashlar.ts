// Ashlar: dressed stone laid in courses, the way Hokie Stone walls are built on campus.
// Every listing (and every member) gets its own stretch of wall, drawn from its id, so a
// listing without a photo is still recognisable and the same listing always looks the same.
// Pure: no DOM, so it renders on the server and is unit-tested.

export type Palette = "base" | "pink" | "dark";

export type Stone = {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  /** a pale top-left edge, as light catches a dressed face */
  lit: boolean;
  /** a faint bottom-right shadow, as on a recessed joint */
  shaded: boolean;
};

export type Wall = { mortar: string; palette: Palette; stones: Stone[] };

/** Weighted tones read from Hokie Stone: greys, tans, the pink, and the odd dark stone. */
const TONES: Record<Palette, [string, number][]> = {
  base: [["#D7D2CB", 30], ["#E4DED5", 20], ["#C9AFA6", 12], ["#CDC4B9", 16], ["#BFB5AA", 10], ["#DDD3CA", 8], ["#A89C93", 6], ["#8E7A76", 3], ["#B9A49A", 5]],
  pink: [["#C9AFA6", 26], ["#D7C3BA", 18], ["#D7D2CB", 18], ["#E4DED5", 12], ["#BBA096", 10], ["#CDC4B9", 8], ["#9C8079", 3]],
  dark: [["#BFB5AA", 22], ["#A89C93", 16], ["#CDC4B9", 18], ["#D7D2CB", 14], ["#8E8580", 8], ["#C9AFA6", 8], ["#7B706B", 4]],
};

export const MORTAR = "#EFEAE3";
const COURSES = [13, 17, 21, 26, 31, 38];

/** mulberry32 seeded from a string hash: tiny, fast, good enough for pictures. */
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

function pick(rand: () => number, tones: [string, number][]): string {
  const total = tones.reduce((sum, [, w]) => sum + w, 0);
  let t = rand() * total;
  for (const [colour, w] of tones) {
    t -= w;
    if (t < 0) return colour;
  }
  return tones[0][0];
}

/**
 * Random-height courses; within a course, stones of random length, now and then split into two
 * stacked or side by side, each nudged a fraction of a pixel so the joints are not ruler-straight.
 * Courses and the first stone of each start off the frame, so edges are always cut stone.
 * `scale` makes stones bigger (a hero) or smaller (an avatar).
 */
export function ashlar(seed: string, width: number, height: number, scale = 1): Wall {
  const rand = seededRandom(seed);
  const r0 = rand();
  const palette: Palette = r0 < 0.62 ? "base" : r0 < 0.84 ? "pink" : "dark";
  const tones = TONES[palette];
  const gap = Math.max(1.2, 2.2 * scale);
  const stones: Stone[] = [];

  const lay = (x: number, y: number, w: number, h: number) => {
    const jx = (rand() - 0.5) * 1.6 * scale;
    const jy = (rand() - 0.5) * 1.6 * scale;
    stones.push({
      x: round(x + jx),
      y: round(y + jy),
      w: round(Math.max(1, w - gap)),
      h: round(Math.max(1, h - gap)),
      fill: pick(rand, tones),
      lit: rand() < 0.55,
      shaded: rand() < 0.35,
    });
  };

  let y = -rand() * 12 * scale;
  while (y < height) {
    const course = COURSES[Math.floor(rand() * COURSES.length)] * scale * (0.92 + rand() * 0.2);
    let x = -rand() * 34 * scale;
    while (x < width) {
      const w = course * (0.85 + rand() * 2.3);
      if (rand() < 0.2 && course > 18 * scale) {
        const a = 0.38 + rand() * 0.24;
        lay(x, y, w, course * a);
        lay(x, y + course * a, w, course * (1 - a));
      } else if (rand() < 0.12) {
        const b = 0.4 + rand() * 0.2;
        lay(x, y, w * b, course);
        lay(x + w * b, y, w * (1 - b), course);
      } else {
        lay(x, y, w, course);
      }
      x += w;
    }
    y += course;
  }
  return { mortar: MORTAR, palette, stones };
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
