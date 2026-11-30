// Canvas drawing. Reads drafts, never changes them.

import { item, mouldShape, totalUnits, MOULD_UNITS, type Draft } from '../engine/index.ts';
import { drawTopping, isFace } from './toppings.ts';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const INK = '#33223F';
const MOULD_LINE = '#7FB3C8';

/** Fit a mould's silhouette inside a box. */
export function fitPop(mouldId: string, box: Box, fill = 0.8, maxW = 0.75): Box {
  const { aspect } = mouldShape(mouldId);
  let h = box.h * fill;
  let w = h * aspect;
  if (w > box.w * maxW) {
    w = box.w * maxW;
    h = w / aspect;
  }
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

/** Screen y for a pop-space y. In the mould the pop is upside down. */
const sy = (r: Box, py: number, flip: boolean) => (flip ? r.y + (1 - py) * r.h : r.y + py * r.h);

export function tracePoly(ctx: CanvasRenderingContext2D, mouldId: string, r: Box, flip: boolean) {
  const poly = mouldShape(mouldId).poly;
  ctx.beginPath();
  poly.forEach(([px, py], i) => {
    const X = r.x + px * r.w;
    const Y = sy(r, py, flip);
    if (i === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  });
  ctx.closePath();
}

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function drawLayers(
  ctx: CanvasRenderingContext2D,
  d: Draft,
  r: Box,
  flip: boolean,
  wave: { t: number; on: boolean },
) {
  let cum = 0;
  d.layers.forEach((layer, i) => {
    const a = cum / MOULD_UNITS;
    cum += layer.units;
    const b = cum / MOULD_UNITS;
    const y1 = sy(r, b, flip);
    const y2 = sy(r, a, flip);
    const top = Math.min(y1, y2);
    const bottom = Math.max(y1, y2);
    const colour = item(layer.flavourId).colour;
    const isLast = i === d.layers.length - 1;

    ctx.fillStyle = colour;
    if (flip && isLast && wave.on) {
      ctx.beginPath();
      ctx.moveTo(r.x - 4, bottom + 1);
      for (let x = 0; x <= r.w + 8; x += 6) {
        ctx.lineTo(r.x - 4 + x, top + Math.sin(x / 14 + wave.t * 9) * 2.5);
      }
      ctx.lineTo(r.x + r.w + 4, bottom + 1);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(r.x - 4, top, r.w + 8, bottom - top + 1);
    }

    drawPattern(ctx, layer.flavourId, r, top, bottom, i);

    if (layer.flavourId === 'candy') {
      const dots = ['#FFFFFF', '#FFE15C', '#5568D8', '#8BD14E'];
      const n = Math.round((bottom - top) * r.w * 0.004);
      for (let k = 0; k < n; k++) {
        ctx.fillStyle = dots[k % dots.length];
        const x = r.x + hash(k + i * 97) * r.w;
        const y = top + 3 + hash(k * 3.1 + i) * Math.max(0, bottom - top - 6);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.5, r.w * 0.018), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // a soft seam between layers
    if (i > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(r.x - 4, flip ? bottom - 1.5 : top - 1, r.w + 8, 2.5);
    }
  });
}

/** Seasonal flavours carry a pattern so they read at a glance, not by colour alone. */
function drawPattern(ctx: CanvasRenderingContext2D, id: string, r: Box, top: number, bottom: number, i: number) {
  const h = bottom - top;
  if (h <= 1) return;
  const u = r.w / 10;
  ctx.save();
  ctx.beginPath();
  ctx.rect(r.x - 4, top, r.w + 8, h);
  ctx.clip();
  if (id === 'candy-cane') {
    ctx.fillStyle = '#D62246';
    for (let x = r.x - h - u * 2; x < r.x + r.w + u * 2; x += u * 2.4) {
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x + u, bottom);
      ctx.lineTo(x + u + h, top);
      ctx.lineTo(x + h, top);
      ctx.fill();
    }
  } else if (id === 'gingerbread') {
    ctx.fillStyle = '#FFF3DA';
    const n = Math.round((h * r.w) / (u * u * 3));
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      ctx.arc(r.x + hash(k + i * 31) * r.w, top + 2 + hash(k * 7 + i) * (h - 4), Math.max(1.5, u * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'pavlova') {
    const fruit = ['#E0304E', '#7CC63F', '#FFC93C'];
    const n = Math.round((h * r.w) / (u * u * 4));
    for (let k = 0; k < n; k++) {
      ctx.fillStyle = fruit[k % 3];
      const x = r.x + hash(k * 3 + i * 17) * r.w;
      const y = top + 3 + hash(k * 5 + i) * (h - 6);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2, u * (k % 3 === 2 ? 0.2 : 0.38)), 0, Math.PI * 2);
      ctx.fill();
      if (k % 3 === 1) {
        ctx.fillStyle = '#33223F';
        ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
      }
    }
  } else if (id === 'galaxy') {
    for (const [cx, col] of [
      [0.25, 'rgba(155,89,208,0.7)'],
      [0.7, 'rgba(79,99,216,0.7)'],
      [0.5, 'rgba(255,92,200,0.45)'],
    ] as const) {
      const gx = r.x + cx * r.w;
      const gy = top + h * (0.3 + hash(i + cx * 10) * 0.4);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(h, r.w) * 0.5);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(r.x - 4, top, r.w + 8, h);
    }
    ctx.fillStyle = '#FFFFFF';
    const n = Math.round((h * r.w) / (u * u * 1.5));
    for (let k = 0; k < n; k++) {
      const s = 0.8 + hash(k * 3 + i) * 1.8;
      ctx.globalAlpha = 0.6 + hash(k + 4) * 0.4;
      ctx.fillRect(r.x + hash(k * 7 + i * 5) * r.w, top + hash(k * 11 + i) * h, s, s);
    }
    ctx.globalAlpha = 1;
  } else if (id === 'unicorn-swirl') {
    const bands = ['#FFC2E2', '#E0CCFF', '#C9F0E4', '#FFF5B8', '#BFE3FF'];
    const bw = u * 1.6;
    let k = 0;
    for (let x = r.x - h - bw * 2; x < r.x + r.w + bw; x += bw, k++) {
      ctx.fillStyle = bands[k % bands.length];
      ctx.beginPath();
      ctx.moveTo(x, bottom);
      ctx.lineTo(x + bw, bottom);
      ctx.lineTo(x + bw + h, top);
      ctx.lineTo(x + h, top);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    const n = Math.round((h * r.w) / (u * u * 3));
    for (let k2 = 0; k2 < n; k2++) {
      ctx.fillRect(r.x + hash(k2 * 5 + i) * r.w, top + hash(k2 * 3 + i * 7) * h, 1.8, 1.8);
    }
  } else if (id === 'rose-raspberry') {
    ctx.fillStyle = '#FFC2D4';
    const n = Math.round((h * r.w) / (u * u * 4));
    for (let k = 0; k < n; k++) {
      const x = r.x + hash(k * 4 + i * 11) * r.w;
      const y = top + 4 + hash(k * 6 + i) * (h - 8);
      const s = Math.max(2, u * 0.28);
      ctx.beginPath();
      ctx.moveTo(x, y + s);
      ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
      ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y, x, y + s);
      ctx.fill();
    }
  } else if (id === 'choc-egg') {
    ctx.strokeStyle = 'rgba(255,233,200,0.55)';
    ctx.lineWidth = Math.max(2, u * 0.25);
    for (let y = top + u; y < bottom; y += u * 1.6) {
      ctx.beginPath();
      for (let x = r.x - 4; x <= r.x + r.w + 4; x += 4) {
        const yy = y + Math.sin((x - r.x) / (u * 1.2) + i) * u * 0.35;
        if (x === r.x - 4) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else if (id === 'pumpkin-spice') {
    ctx.fillStyle = '#9A4F17';
    const n = Math.round((h * r.w) / (u * u * 2));
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      ctx.arc(r.x + hash(k * 3 + i * 29) * r.w, top + 2 + hash(k * 8 + i) * (h - 4), Math.max(1, u * 0.1), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === 'witch-brew') {
    ctx.strokeStyle = 'rgba(230,255,200,0.75)';
    ctx.lineWidth = 1.5;
    const n = Math.round((h * r.w) / (u * u * 5));
    for (let k = 0; k < n; k++) {
      ctx.beginPath();
      ctx.arc(r.x + hash(k * 5 + i * 3) * r.w, top + 3 + hash(k * 2 + i * 7) * (h - 6), Math.max(2, u * (0.15 + hash(k) * 0.25)), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (id === 'birthday-cake') {
    const cols = ['#F0527E', '#4F63D8', '#8BD14E', '#FF8A2B', '#9B59D0'];
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, u * 0.22);
    const n = Math.round((h * r.w) / (u * u * 2.5));
    for (let k = 0; k < n; k++) {
      const x = r.x + hash(k * 2 + i * 13) * r.w;
      const y = top + 3 + hash(k * 9 + i) * (h - 6);
      const a = hash(k + 77) * Math.PI;
      ctx.strokeStyle = cols[k % cols.length];
      ctx.beginPath();
      ctx.moveTo(x - Math.cos(a) * u * 0.3, y - Math.sin(a) * u * 0.3);
      ctx.lineTo(x + Math.cos(a) * u * 0.3, y + Math.sin(a) * u * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGloss(ctx: CanvasRenderingContext2D, r: Box, alpha: number) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  const gw = Math.max(5, r.w * 0.09);
  const gx = r.x + r.w * 0.16;
  const gy = r.y + r.h * 0.12;
  const gh = r.h * 0.7;
  ctx.beginPath();
  ctx.roundRect(gx, gy, gw, gh, gw / 2);
  ctx.fill();
}

export function drawStick(
  ctx: CanvasRenderingContext2D,
  stickId: string,
  cx: number,
  top: number,
  bottom: number,
  w: number,
) {
  const x = cx - w / 2;
  const h = bottom - top;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, top, w, h, w / 2);
  ctx.fillStyle = stickId === 'gold' ? '#E8C24A' : stickId === 'glitter' ? '#C9B6F2' : '#E8BE86';
  ctx.fill();
  ctx.clip();
  if (stickId === 'striped') {
    ctx.fillStyle = '#F0527E';
    for (let y = top - w; y < bottom; y += w * 1.1) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y - w * 0.6);
      ctx.lineTo(x + w, y - w * 0.6 + w * 0.45);
      ctx.lineTo(x, y + w * 0.45);
      ctx.fill();
    }
  } else if (stickId === 'candy-cane-stick') {
    ctx.fillStyle = '#FFF7F0';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = '#D62246';
    for (let y = top - w; y < bottom; y += w * 1.3) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y - w * 0.7);
      ctx.lineTo(x + w, y - w * 0.7 + w * 0.55);
      ctx.lineTo(x, y + w * 0.55);
      ctx.fill();
    }
  } else if (stickId === 'crystal-stick') {
    const g = ctx.createLinearGradient(x, top, x + w, top);
    g.addColorStop(0, '#9FDCF5');
    g.addColorStop(0.45, '#F2FBFF');
    g.addColorStop(1, '#7CC8EC');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1;
    for (let y = top + w; y < bottom; y += w * 1.4) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(cx, y - w * 0.4);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }
  } else if (stickId === 'neon-stick') {
    const g = ctx.createLinearGradient(x, top, x, bottom);
    g.addColorStop(0, '#FF4FD8');
    g.addColorStop(0.5, '#9B59FF');
    g.addColorStop(1, '#2FE0FF');
    ctx.fillStyle = g;
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(cx - w * 0.12, top, w * 0.24, h);
  } else if (stickId === 'heart-stick') {
    ctx.fillStyle = '#FF9CB8';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = '#E0304E';
    for (let y = top + w * 0.7; y < bottom; y += w * 1.3) {
      const s = w * 0.28;
      ctx.beginPath();
      ctx.moveTo(cx, y + s);
      ctx.bezierCurveTo(cx - s * 1.4, y, cx - s * 0.6, y - s * 1.1, cx, y - s * 0.4);
      ctx.bezierCurveTo(cx + s * 0.6, y - s * 1.1, cx + s * 1.4, y, cx, y + s);
      ctx.fill();
    }
  } else if (stickId === 'pastel-stick') {
    const bands = ['#FFC2D4', '#FFF0A8', '#C9F0C0', '#BFE3FF', '#E0CCFF'];
    bands.forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, top + (h * k) / bands.length, w, h / bands.length + 1);
    });
  } else if (stickId === 'spooky-stick') {
    ctx.fillStyle = '#F28A2E';
    ctx.fillRect(x, top, w, h);
    ctx.fillStyle = '#33223F';
    for (let y = top - w; y < bottom; y += w * 1.2) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y - w * 0.6);
      ctx.lineTo(x + w, y - w * 0.6 + w * 0.5);
      ctx.lineTo(x, y + w * 0.5);
      ctx.fill();
    }
  } else if (stickId === 'polka') {
    ctx.fillStyle = '#5568D8';
    for (let y = top + w * 0.6, k = 0; y < bottom; y += w * 0.9, k++) {
      ctx.beginPath();
      ctx.arc(cx + (k % 2 ? w * 0.18 : -w * 0.18), y, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stickId === 'rainbow') {
    const bands = ['#F0527E', '#FF8A2B', '#FFE15C', '#8BD14E', '#5568D8', '#9B59D0'];
    bands.forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.fillRect(x, top + (h * k) / bands.length, w, h / bands.length + 1);
    });
  } else if (stickId === 'gold' || stickId === 'glitter') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let k = 0; k < h / 4; k++) {
      ctx.fillRect(x + hash(k) * w, top + hash(k + 50) * h, 1.6, 1.6);
    }
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(cx + w * 0.15, top, w * 0.2, h);
  }
  ctx.restore();
}

export interface MouldScene {
  t: number;
  pouringFlavour: string | null;
  stickProgress: number; // 0 = above, 1 = fully in
  frost: number; // 0..1
  canvasTop: number;
}

/** The mould, upside down, with its liquid layers. Returns the pop's box. */
export function drawMould(ctx: CanvasRenderingContext2D, box: Box, d: Draft, s: MouldScene): Box {
  const r = fitPop(d.mouldId, { ...box, y: box.y + box.h * 0.08, h: box.h * 0.9 }, 0.8, 0.62);
  const lw = Math.max(3, r.w * 0.03);

  // tray shadow
  ctx.fillStyle = 'rgba(51,34,63,0.08)';
  ctx.beginPath();
  ctx.ellipse(r.x + r.w / 2, r.y + r.h + lw * 3, r.w * 0.7, lw * 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // stick (behind the mould and liquid)
  if (d.stickInserted || s.stickProgress < 1) {
    const sw = Math.min(22, Math.max(10, r.w * 0.16));
    const len = r.h * 0.62;
    const lift = (1 - s.stickProgress) * r.h * 0.5;
    if (d.stickInserted) {
      drawStick(ctx, d.stickId, r.x + r.w / 2, r.y - len * 0.6 - lift, r.y + len * 0.4 - lift, sw);
    }
  }

  // body
  ctx.lineJoin = 'round';
  tracePoly(ctx, d.mouldId, r, true);
  ctx.fillStyle = 'rgba(233,247,251,0.9)';
  ctx.fill();

  ctx.save();
  tracePoly(ctx, d.mouldId, r, true);
  ctx.clip();
  drawLayers(ctx, d, r, true, { t: s.t, on: !!s.pouringFlavour });
  if (s.frost > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.6 * s.frost})`;
    ctx.fillRect(r.x, r.y, r.w, r.h);
  }
  drawGloss(ctx, r, 0.45);
  ctx.restore();

  tracePoly(ctx, d.mouldId, r, true);
  ctx.strokeStyle = MOULD_LINE;
  ctx.lineWidth = lw;
  ctx.stroke();

  // the open end, where we pour and the stick goes in
  const neckW = Math.max(34, r.w * 0.38);
  ctx.beginPath();
  ctx.roundRect(r.x + (r.w - neckW) / 2, r.y - lw * 2.2, neckW, lw * 2.6, lw * 1.3);
  ctx.fillStyle = '#BFE0EC';
  ctx.fill();
  ctx.strokeStyle = MOULD_LINE;
  ctx.lineWidth = lw * 0.7;
  ctx.stroke();

  // fill marks
  ctx.font = `800 ${Math.round(Math.max(11, r.w * 0.075))}px Nunito, system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#4F4060';
  ctx.fillStyle = '#4F4060';
  ctx.lineWidth = 2;
  for (const u of [25, 50, 75]) {
    const y = r.y + (1 - u / 100) * r.h;
    const x = r.x + r.w + lw * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 9, y);
    ctx.stroke();
    ctx.fillText(String(u), x + 13, y);
  }

  // the stream while pouring
  if (s.pouringFlavour) {
    const surface = r.y + (1 - totalUnits(d) / MOULD_UNITS) * r.h;
    const cx = r.x + r.w / 2 + Math.sin(s.t * 23) * 1.2;
    const w = Math.max(7, r.w * 0.06);
    ctx.fillStyle = item(s.pouringFlavour).colour;
    ctx.beginPath();
    ctx.roundRect(cx - w / 2, s.canvasTop, w, surface - s.canvasTop + 2, w / 2);
    ctx.fill();
    for (let k = 0; k < 3; k++) {
      const p = (s.t * 3 + k / 3) % 1;
      ctx.beginPath();
      ctx.arc(cx + (k - 1) * w * 1.4 * p, surface - 10 * Math.sin(p * Math.PI), w * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return r;
}

/** How far a pop's stick reaches below the pop, as a share of the pop's height. */
export const STICK_BELOW = 0.38;

/** Where to draw an upright pop (and its stick) so both fit in a box. */
export function popRect(mouldId: string, box: Box, maxW = 0.6): Box {
  const r = fitPop(mouldId, { ...box, h: box.h / (1 + STICK_BELOW) }, 1, maxW);
  return { ...r, y: box.y + (box.h - r.h * (1 + STICK_BELOW)) / 2 };
}

export function drawPopStick(ctx: CanvasRenderingContext2D, r: Box, d: Draft) {
  const sw = Math.min(26, Math.max(8, r.w * 0.17));
  drawStick(ctx, d.stickId, r.x + r.w / 2, r.y + r.h * 0.7, r.y + r.h * (1 + STICK_BELOW), sw);
}

function drawCoating(ctx: CanvasRenderingContext2D, r: Box, d: Draft) {
  if (d.coverage === 'none' || !d.coatingId) return;
  const colour = item(d.coatingId).colour;
  const edge = r.y + (d.coverage === 'half' ? 0.5 : 0.93) * r.h;
  const dw = r.w / 8;
  if (d.coatingId === 'gold-choc') {
    const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h * 0.6);
    g.addColorStop(0, '#B07A18');
    g.addColorStop(0.35, '#F7D774');
    g.addColorStop(0.55, '#FFF2B8');
    g.addColorStop(0.75, '#E0AE38');
    g.addColorStop(1, '#9C6A12');
    ctx.fillStyle = g;
  } else ctx.fillStyle = colour;
  ctx.fillRect(r.x - 6, r.y - 6, r.w + 12, edge - r.y + 6);
  for (let k = 0; k < 7; k++) {
    const x = r.x + ((k + 0.5) / 7) * r.w;
    const len = r.h * (0.02 + 0.07 * hash(k + 11));
    ctx.beginPath();
    ctx.roundRect(x - dw / 2, edge - dw / 2, dw, len + dw / 2, dw / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + r.w / 14, edge, dw * 0.45, 0, Math.PI);
    ctx.fill();
  }
  if (d.coatingId === 'galaxy-glaze') {
    // nebula clouds and stars in the glaze
    ctx.save();
    ctx.beginPath();
    ctx.rect(r.x - 6, r.y - 6, r.w + 12, edge - r.y + 6);
    ctx.clip();
    for (const [cx, cy, col] of [
      [0.3, 0.25, 'rgba(155,89,208,0.55)'],
      [0.7, 0.45, 'rgba(79,99,216,0.5)'],
      [0.45, 0.6, 'rgba(255,92,200,0.35)'],
    ] as const) {
      const gx = r.x + cx * r.w;
      const gy = r.y + cy * (edge - r.y);
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r.w * 0.45);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(r.x - 6, r.y - 6, r.w + 12, edge - r.y + 6);
    }
    ctx.fillStyle = '#FFFFFF';
    for (let k = 0; k < 40; k++) {
      ctx.globalAlpha = 0.5 + hash(k + 70) * 0.5;
      const s = 0.8 + hash(k + 90) * 1.6;
      ctx.fillRect(r.x + hash(k + 50) * r.w, r.y + hash(k + 60) * (edge - r.y), s, s);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.fillStyle = d.coatingId === 'gold-choc' ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.25)';
  ctx.fillRect(r.x + r.w * 0.62, r.y, r.w * 0.06, edge - r.y);
}

/** The finished pop, right way up, with coating and toppings. */
export function drawPop(ctx: CanvasRenderingContext2D, r: Box, d: Draft, opts: { stick?: boolean } = {}) {
  if (opts.stick !== false) drawPopStick(ctx, r, d);

  ctx.save();
  ctx.lineJoin = 'round';
  tracePoly(ctx, d.mouldId, r, false);
  ctx.clip();
  drawLayers(ctx, d, r, false, { t: 0, on: false });
  drawCoating(ctx, r, d);
  // frosted surface
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  for (let k = 0; k < 70; k++) {
    ctx.fillRect(r.x + hash(k) * r.w, r.y + hash(k + 200) * r.h, 1.8, 1.8);
  }
  drawGloss(ctx, r, 0.4);
  d.toppings.forEach((t, i) => {
    if (!isFace(t.id)) drawTopping(ctx, t, r, i);
  });
  ctx.restore();

  tracePoly(ctx, d.mouldId, r, false);
  ctx.strokeStyle = 'rgba(51,34,63,0.14)';
  ctx.lineWidth = Math.max(2, r.w * 0.02);
  ctx.stroke();

  d.toppings.forEach((t, i) => {
    if (isFace(t.id)) drawTopping(ctx, t, r, i);
  });
}

/** Scene behind the finished pop. */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  id: string,
  W: number,
  H: number,
  t: number,
  still: boolean,
) {
  switch (id) {
    case 'beach': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9FDDF3');
      g.addColorStop(0.6, '#E6F7FC');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFD45C';
      ctx.beginPath();
      ctx.arc(W * 0.82, H * 0.14, Math.min(W, H) * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5DBFE0';
      ctx.fillRect(0, H * 0.66, W, H * 0.1);
      ctx.fillStyle = '#F6DFA8';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.78);
      ctx.quadraticCurveTo(W / 2, H * 0.72, W, H * 0.78);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      break;
    }
    case 'snowy-night': {
      ctx.fillStyle = '#2E3A66';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      for (let k = 0; k < 40; k++) {
        const y = (hash(k) * H + (still ? 0 : t * 20 * (0.5 + hash(k + 9)))) % H;
        ctx.beginPath();
        ctx.arc(hash(k + 40) * W, y, 1 + hash(k + 80) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#E9F1FF';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      break;
    }
    case 'candy-land': {
      ctx.fillStyle = '#FFD6EC';
      ctx.fillRect(0, 0, W, H);
      const cols = ['#FF8BD1', '#9AD7FF', '#FFE15C', '#B5E04A'];
      for (let k = 0; k < 14; k++) {
        ctx.fillStyle = cols[k % 4];
        ctx.globalAlpha = 0.5;
        ctx.beginPath();
        ctx.arc(hash(k + 3) * W, hash(k + 30) * H * 0.8, 6 + hash(k) * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFB3DA';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      break;
    }
    case 'beach-christmas': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9FDDF3');
      g.addColorStop(0.6, '#E6F7FC');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFD45C';
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.13, Math.min(W, H) * 0.07, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5DBFE0';
      ctx.fillRect(0, H * 0.66, W, H * 0.1);
      ctx.fillStyle = '#F6DFA8';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.78);
      ctx.quadraticCurveTo(W / 2, H * 0.72, W, H * 0.78);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      // a palm tree in fairy lights
      const px = W * 0.12;
      ctx.strokeStyle = '#A0703F';
      ctx.lineWidth = Math.max(6, W * 0.03);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px, H * 0.86);
      ctx.quadraticCurveTo(px + W * 0.06, H * 0.55, px + W * 0.02, H * 0.3);
      ctx.stroke();
      ctx.fillStyle = '#3FA66B';
      for (let k = 0; k < 5; k++) {
        ctx.save();
        ctx.translate(px + W * 0.02, H * 0.3);
        ctx.rotate(-2.6 + k * 0.6);
        ctx.beginPath();
        ctx.ellipse(W * 0.08, 0, W * 0.09, W * 0.025, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      const lights = ['#FFD45C', '#E0304E', '#4F63D8', '#FF8BD1'];
      for (let k = 0; k < 7; k++) {
        const yy = H * 0.36 + k * H * 0.07;
        const on = still || Math.floor(t * 2 + k) % 3 !== 0;
        ctx.fillStyle = on ? lights[k % 4] : '#C9B48A';
        ctx.beginPath();
        ctx.arc(px + W * 0.02 + Math.sin(k * 1.7) * W * 0.02, yy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'aurora': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#0B1733');
      g.addColorStop(1, '#1E3566');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFFFFF';
      for (let k = 0; k < 40; k++) {
        ctx.globalAlpha = 0.4 + hash(k + 3) * 0.6;
        ctx.fillRect(hash(k + 11) * W, hash(k + 22) * H * 0.7, 1.6, 1.6);
      }
      ctx.globalAlpha = 1;
      const bands: [string, number][] = [
        ['rgba(80,255,180,0.55)', 0.22],
        ['rgba(120,150,255,0.45)', 0.32],
        ['rgba(225,110,255,0.35)', 0.42],
      ];
      bands.forEach(([col, base], k) => {
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) {
          const y = H * base + Math.sin(x / (W * 0.18) + (still ? 0 : t * 0.6) + k * 1.7) * H * 0.05;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H * (base + 0.25));
        ctx.lineTo(0, H * (base + 0.25));
        ctx.closePath();
        const gg = ctx.createLinearGradient(0, H * base - H * 0.06, 0, H * (base + 0.25));
        gg.addColorStop(0, col);
        gg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gg;
        ctx.fill();
      });
      ctx.fillStyle = '#E9F1FF';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.86);
      ctx.quadraticCurveTo(W * 0.5, H * 0.8, W, H * 0.86);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      break;
    }
    case 'underwater': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#5CC6EE');
      g.addColorStop(1, '#1D6FA8');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      for (let k = 0; k < 4; k++) {
        const x0 = W * (0.1 + k * 0.25) + (still ? 0 : Math.sin(t * 0.4 + k) * 10);
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + W * 0.08, 0);
        ctx.lineTo(x0 + W * 0.2, H * 0.8);
        ctx.lineTo(x0 + W * 0.05, H * 0.8);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 14; k++) {
        const x = hash(k + 31) * W + (still ? 0 : Math.sin(t * 2 + k) * 4);
        const y = ((hash(k + 7) * H - (still ? 0 : t * 30 * (0.5 + hash(k)))) % H + H) % H;
        ctx.beginPath();
        ctx.arc(x, y, 2 + hash(k + 2) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#F4D9A6';
      ctx.fillRect(0, H * 0.86, W, H * 0.14);
      const coral = ['#FF7A8A', '#FF9F5C', '#C46BE0'];
      for (let k = 0; k < 4; k++) {
        const cx2 = W * (0.06 + k * 0.29);
        ctx.strokeStyle = coral[k % 3];
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx2, H * 0.9);
        ctx.lineTo(cx2, H * 0.78);
        ctx.moveTo(cx2, H * 0.84);
        ctx.lineTo(cx2 - 8, H * 0.79);
        ctx.moveTo(cx2, H * 0.82);
        ctx.lineTo(cx2 + 8, H * 0.76);
        ctx.stroke();
      }
      break;
    }
    case 'love-hearts': {
      ctx.fillStyle = '#FFD1DF';
      ctx.fillRect(0, 0, W, H);
      const cols = ['#FF5C8A', '#FF9CB8', '#E0304E', '#FFFFFF'];
      for (let k = 0; k < 16; k++) {
        const s = 6 + hash(k + 5) * 12;
        const x = hash(k + 41) * W;
        const y = ((hash(k + 9) * H - (still ? 0 : t * 14 * (0.5 + hash(k)))) % H + H) % H;
        ctx.fillStyle = cols[k % cols.length];
        ctx.globalAlpha = 0.7;
        ctx.beginPath();
        ctx.moveTo(x, y + s);
        ctx.bezierCurveTo(x - s * 1.4, y, x - s * 0.6, y - s * 1.1, x, y - s * 0.4);
        ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.4, y, x, y + s);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFB8CD';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      break;
    }
    case 'spring': {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#CDEBFF');
      g.addColorStop(0.7, '#EEF9FF');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#9BDB7A';
      ctx.beginPath();
      ctx.moveTo(0, H * 0.78);
      ctx.quadraticCurveTo(W * 0.3, H * 0.7, W * 0.6, H * 0.78);
      ctx.quadraticCurveTo(W * 0.85, H * 0.84, W, H * 0.76);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      const petals = ['#FFFFFF', '#FFE15C', '#FF9CB8', '#C9B6F2'];
      for (let k = 0; k < 9; k++) {
        const fx = hash(k + 3) * W;
        const fy = H * (0.82 + hash(k + 8) * 0.14);
        ctx.fillStyle = petals[k % 4];
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FFB52E';
        ctx.beginPath();
        ctx.arc(fx, fy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'haunted': {
      ctx.fillStyle = '#3A2A5C';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.arc(W * 0.8, H * 0.15, Math.min(W, H) * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3A2A5C';
      ctx.beginPath();
      ctx.arc(W * 0.77, H * 0.13, Math.min(W, H) * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1E1436';
      for (let k = 0; k < 4; k++) {
        const bx = ((hash(k + 2) * W + (still ? 0 : t * 25 * (k % 2 ? 1 : -1))) % W + W) % W;
        const by = H * (0.12 + hash(k + 6) * 0.3);
        const flap = still ? 0 : Math.sin(t * 10 + k) * 3;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - 7, by - 6 - flap, bx - 14, by - 2);
        ctx.quadraticCurveTo(bx - 7, by + 1, bx, by + 4);
        ctx.quadraticCurveTo(bx + 7, by + 1, bx + 14, by - 2);
        ctx.quadraticCurveTo(bx + 7, by - 6 - flap, bx, by);
        ctx.fill();
      }
      ctx.fillStyle = '#2A1E44';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      ctx.fillStyle = '#F28A2E';
      for (const px of [0.12, 0.88]) {
        ctx.beginPath();
        ctx.ellipse(W * px, H * 0.86, 13, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'party': {
      ctx.fillStyle = '#FFE3F1';
      ctx.fillRect(0, 0, W, H);
      const cols = ['#F0527E', '#FFC93C', '#4F63D8', '#8BD14E', '#9B59D0'];
      // bunting
      ctx.strokeStyle = 'rgba(51,34,63,0.3)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.06);
      ctx.quadraticCurveTo(W / 2, H * 0.14, W, H * 0.06);
      ctx.stroke();
      const flags = 9;
      for (let k = 0; k < flags; k++) {
        const x = ((k + 0.5) / flags) * W;
        const y = H * 0.06 + Math.sin((x / W) * Math.PI) * H * 0.04;
        ctx.fillStyle = cols[k % cols.length];
        ctx.beginPath();
        ctx.moveTo(x - W * 0.035, y);
        ctx.lineTo(x + W * 0.035, y);
        ctx.lineTo(x, y + H * 0.06);
        ctx.fill();
      }
      // balloons
      for (let k = 0; k < 3; k++) {
        const bx = W * (k === 1 ? 0.88 : 0.08 + k * 0.05);
        const by = H * (0.3 + k * 0.08) + (still ? 0 : Math.sin(t * 1.5 + k) * 4);
        ctx.strokeStyle = 'rgba(51,34,63,0.3)';
        ctx.beginPath();
        ctx.moveTo(bx, by + H * 0.06);
        ctx.lineTo(bx + 4, by + H * 0.22);
        ctx.stroke();
        ctx.fillStyle = cols[(k + 2) % cols.length];
        ctx.beginPath();
        ctx.ellipse(bx, by, W * 0.05, H * 0.06, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FFC8E0';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      break;
    }
    case 'christmas': {
      ctx.fillStyle = '#2F6B4A';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#1F4A33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, H * 0.12);
      ctx.quadraticCurveTo(W / 2, H * 0.24, W, H * 0.12);
      ctx.stroke();
      const lights = ['#FFD45C', '#E0304E', '#9AD7FF', '#FF8BD1'];
      for (let k = 0; k < 9; k++) {
        const x = ((k + 0.5) / 9) * W;
        const y = H * 0.12 + Math.sin((x / W) * Math.PI) * H * 0.06 + 6;
        const on = still || Math.floor(t * 2 + k) % 3 !== 0;
        ctx.fillStyle = on ? lights[k % 4] : '#4C7A60';
        ctx.beginPath();
        ctx.ellipse(x, y, 5, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#F4F7F2';
      ctx.fillRect(0, H * 0.84, W, H * 0.16);
      break;
    }
    default: {
      // pastel kitchen
      ctx.fillStyle = '#E8F7F0';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(127,179,160,0.25)';
      ctx.lineWidth = 2;
      const tile = 44;
      for (let x = tile; x < W; x += tile) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H * 0.8);
        ctx.stroke();
      }
      for (let y = tile; y < H * 0.8; y += tile) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#F3E3D0';
      ctx.fillRect(0, H * 0.8, W, H * 0.2);
      ctx.fillStyle = '#E6CFB3';
      ctx.fillRect(0, H * 0.8, W, 6);
    }
  }
}

/** A plain silhouette for the mould picker. */
export function drawSilhouette(
  ctx: CanvasRenderingContext2D,
  mouldId: string,
  box: Box,
  fill: string,
) {
  const r = fitPop(mouldId, box, 0.82, 0.82);
  ctx.lineJoin = 'round';
  tracePoly(ctx, mouldId, r, false);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.save();
  tracePoly(ctx, mouldId, r, false);
  ctx.clip();
  drawGloss(ctx, r, 0.45);
  ctx.restore();
  tracePoly(ctx, mouldId, r, false);
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
