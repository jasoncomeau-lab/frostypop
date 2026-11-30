// Mould silhouettes as polygons in "pop space":
//   x: 0 (left) → 1 (right), y: 0 (tip of the pop) → 1 (stick end).
// The same polygon is used to draw the pop and to check where toppings may go,
// so what you see and what the rules accept always agree.

export type Pt = [number, number];

export interface MouldShape {
  id: string;
  /** width / height of the silhouette's bounding box */
  aspect: number;
  poly: Pt[];
}

const DEG = Math.PI / 180;

function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 18): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const a = (a0 + ((a1 - a0) * i) / n) * DEG;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

function quad(p0: Pt, c: Pt, p1: Pt, n = 14): Pt[] {
  const pts: Pt[] = [];
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    pts.push([
      u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0],
      u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1],
    ]);
  }
  return pts;
}

function shape(id: string, raw: Pt[]): MouldShape {
  const xs = raw.map((p) => p[0]);
  const ys = raw.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const w = maxX - minX;
  const h = maxY - minY;
  return {
    id,
    aspect: w / h,
    poly: raw.map(([x, y]) => [(x - minX) / w, (y - minY) / h]),
  };
}

function roundedBottom(w: number, h: number, r = 10): Pt[] {
  return [...arc(w - r, h - r, r, 0, 90, 6), ...arc(r, h - r, r, 90, 180, 6)];
}

const classic = shape('classic', [
  ...arc(50, 50, 50, 180, 360),
  [100, 170],
  ...roundedBottom(100, 180),
]);

const rocket = shape('rocket', [
  [55, 0],
  ...quad([55, 0], [92, 30], [90, 80]),
  [90, 150],
  [110, 190],
  [110, 200],
  [0, 200],
  [0, 190],
  [20, 150],
  [20, 80],
  ...quad([20, 80], [18, 30], [55, 0]).slice(0, -1),
]);

const heart = shape(
  'heart',
  Array.from({ length: 72 }, (_, i): Pt => {
    const t = (i / 72) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    return [x, y];
  }),
);

const star = shape(
  'star',
  Array.from({ length: 10 }, (_, i): Pt => {
    const r = i % 2 === 0 ? 50 : 24;
    const a = (-90 + i * 36) * DEG;
    return [r * Math.cos(a), r * Math.sin(a)];
  }),
);

const twin = shape('twin', [
  ...arc(30, 30, 30, 180, 360),
  [60, 120],
  [70, 120],
  ...arc(100, 30, 30, 180, 360),
  [130, 170],
  ...roundedBottom(130, 180),
]);

const cat = shape('cat', [
  [0, 60],
  [5, 0],
  [35, 30],
  ...quad([35, 30], [55, 22], [75, 30]),
  [105, 0],
  [110, 60],
  [110, 170],
  ...roundedBottom(110, 180),
]);

const dino = shape('dino', [
  [0, 50],
  [10, 20],
  [25, 45],
  [40, 10],
  [55, 40],
  [70, 5],
  [85, 40],
  [100, 15],
  [112, 45],
  [120, 55],
  [120, 170],
  ...roundedBottom(120, 180),
]);

const tree = shape('tree', [
  [60, 0],
  [84, 40],
  [74, 42],
  [102, 88],
  [90, 90],
  [120, 150],
  [114, 158],
  [6, 158],
  [0, 150],
  [30, 90],
  [18, 88],
  [46, 42],
  [36, 40],
]);

const egg = shape(
  'egg',
  Array.from({ length: 64 }, (_, i): Pt => {
    const t = (i / 64) * Math.PI * 2;
    const x = Math.cos(t) * 50;
    // narrower at the top, fuller at the bottom
    const y = Math.sin(t) * 66 * (Math.sin(t) < 0 ? 1.08 : 0.92);
    return [x * (1 + 0.12 * Math.sin(t)), y];
  }),
);

const pumpkin = shape('pumpkin', [
  ...Array.from({ length: 72 }, (_, i): Pt => {
    const t = (i / 72) * Math.PI * 2;
    const lobes = 1 + 0.06 * Math.abs(Math.sin(t * 2.5));
    return [Math.cos(t) * 62 * lobes, Math.sin(t) * 52 * lobes + 12];
  }).filter(([x, y]) => !(y < -30 && Math.abs(x) < 8)),
]);

const crownMould = shape('crown-mould', [
  [0, 40],
  ...arc(10, 30, 10, 180, 360, 8).slice(1, -1),
  [20, 40],
  [40, 70],
  [55, 18],
  ...arc(60, 14, 8, 180, 360, 8).slice(1, -1),
  [65, 18],
  [80, 70],
  [100, 40],
  ...arc(110, 30, 10, 180, 360, 8).slice(1, -1),
  [120, 40],
  [120, 160],
  ...roundedBottom(120, 170),
]);

const diamond = shape('diamond', [
  [30, 0],
  [90, 0],
  [120, 40],
  [60, 160],
  [0, 40],
]);

const arch = shape('arch', [...arc(70, 70, 70, 180, 360), [140, 120], [0, 120]]);

export const MOULDS: Record<string, MouldShape> = {
  classic,
  rocket,
  heart,
  star,
  twin,
  cat,
  dino,
  arch,
  tree,
  egg,
  pumpkin,
  'crown-mould': crownMould,
  diamond,
};

export function mouldShape(id: string): MouldShape {
  const m = MOULDS[id];
  if (!m) throw new Error(`Unknown mould: ${id}`);
  return m;
}

/** Ray-casting point-in-polygon test in pop space. */
export function insideSilhouette(mouldId: string, x: number, y: number): boolean {
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return false;
  const poly = mouldShape(mouldId).poly;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
