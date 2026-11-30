// The shop counter, its customers, and the picture of each order.

import {
  createDraft,
  insideSilhouette,
  item,
  type Draft,
  type Order,
  type PlacedTopping,
} from '../engine/index.ts';
import type { Box } from './draw.ts';

type C = CanvasRenderingContext2D;
export type Mood = 'waiting' | 'delighted' | 'happy' | 'unsure';
export type Hat = 'santa' | 'party' | 'hearts' | 'bunny' | 'witch' | null;

const SKIN = ['#F6D3B3', '#E8B58E', '#C68B5E', '#8D5A3B', '#FFE0C7', '#B97A56'];
const HAIR = ['#3B2A20', '#7A4A2E', '#E8B04A', '#C4265A', '#33223F', '#E07A3F', '#5568D8'];
const SHIRT = ['#5568D8', '#FF8A2B', '#8BD14E', '#9B59D0', '#F0527E', '#2FA8A0'];

function seed(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The shop: awning, back wall, a customer and the counter in front. */
export function drawShop(c: C, W: number, H: number, customer: string, mood: Mood, t: number, still: boolean, hat: Hat = null) {
  // wall
  c.fillStyle = '#FFF6E6';
  c.fillRect(0, 0, W, H);
  // awning
  const stripes = 8;
  const aw = W / stripes;
  for (let k = 0; k < stripes; k++) {
    c.fillStyle = k % 2 ? '#FFFFFF' : '#F0527E';
    c.fillRect(k * aw, 0, aw + 1, H * 0.12);
    c.beginPath();
    c.arc(k * aw + aw / 2, H * 0.12, aw / 2, 0, Math.PI);
    c.fill();
  }
  // menu board
  c.fillStyle = '#33223F';
  c.beginPath();
  c.roundRect(W * 0.04, H * 0.24, W * 0.16, H * 0.26, 10);
  c.fill();
  c.fillStyle = '#FFE15C';
  c.fillRect(W * 0.06, H * 0.29, W * 0.09, 4);
  c.fillStyle = '#9AD7FF';
  c.fillRect(W * 0.06, H * 0.34, W * 0.11, 4);
  c.fillStyle = '#FF8BD1';
  c.fillRect(W * 0.06, H * 0.39, W * 0.07, 4);

  drawCustomer(c, { x: W * 0.2, y: H * 0.2, w: W * 0.4, h: H * 0.62 }, customer, mood, t, still, hat);

  // counter
  c.fillStyle = '#7FC4AE';
  c.fillRect(0, H * 0.74, W, H * 0.26);
  c.fillStyle = '#A8DCCB';
  c.fillRect(0, H * 0.74, W, 10);
  c.fillStyle = 'rgba(255,255,255,0.25)';
  for (let x = 20; x < W; x += 40) c.fillRect(x, H * 0.8, 18, H * 0.2);
}

export function drawCustomer(c: C, b: Box, name: string, mood: Mood, t: number, still: boolean, hat: Hat = null) {
  const s = seed(name);
  if (name === 'Ghost') return drawGhostCustomer(c, b, mood, t, still);
  const santa = name === 'Santa';
  const bunny = name === 'Easter Bunny';
  if (bunny) hat = 'bunny';
  const skin = santa ? '#F6D3B3' : bunny ? '#FFFFFF' : SKIN[s % SKIN.length];
  const hair = santa ? '#F4F4F4' : bunny ? '#FFFFFF' : HAIR[(s >>> 3) % HAIR.length];
  const shirt = santa ? '#D62246' : bunny ? '#BFE3FF' : SHIRT[(s >>> 6) % SHIRT.length];
  const style = santa || bunny ? 1 : (s >>> 9) % 4;
  if (santa) hat = 'santa';
  const bob = still ? 0 : Math.sin(t * 2.2) * 3 + (mood === 'delighted' ? Math.abs(Math.sin(t * 7)) * -8 : 0);
  const cx = b.x + b.w / 2;
  const headR = Math.min(b.w * 0.3, b.h * 0.22);
  const headY = b.y + headR * 1.3 + bob;

  // body
  c.fillStyle = shirt;
  c.beginPath();
  c.roundRect(cx - headR * 1.25, headY + headR * 0.85, headR * 2.5, b.h, headR * 0.9);
  c.fill();

  // hair behind
  c.fillStyle = hair;
  if (style === 2) {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      c.beginPath();
      c.arc(cx + Math.cos(a) * headR, headY + Math.sin(a) * headR * 0.95, headR * 0.38, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (style === 3) {
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc(cx + sx * headR * 1.15, headY + headR * 0.2, headR * 0.38, 0, Math.PI * 2);
      c.fill();
    }
  }
  if (style === 0) {
    c.beginPath();
    c.arc(cx, headY - headR * 1.05, headR * 0.42, 0, Math.PI * 2);
    c.fill();
  }

  // head
  c.fillStyle = skin;
  c.beginPath();
  c.arc(cx, headY, headR, 0, Math.PI * 2);
  c.fill();

  // hair on top
  c.fillStyle = hair;
  c.beginPath();
  c.arc(cx, headY - headR * 0.05, headR * 1.02, Math.PI * 1.03, Math.PI * 1.97);
  c.quadraticCurveTo(cx + headR * 0.2, headY - headR * 0.35, cx - headR * 0.95, headY - headR * 0.2);
  c.fill();

  // face
  const ink = '#33223F';
  const ey = headY + headR * 0.05;
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.lineCap = 'round';
  c.lineWidth = Math.max(2, headR * 0.09);
  for (const sx of [-1, 1]) {
    if (mood === 'delighted') {
      c.beginPath();
      c.arc(cx + sx * headR * 0.38, ey + headR * 0.05, headR * 0.13, 1.1 * Math.PI, 1.9 * Math.PI);
      c.stroke();
    } else {
      c.beginPath();
      c.ellipse(cx + sx * headR * 0.38, ey, headR * 0.09, headR * 0.12, 0, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.fillStyle = 'rgba(255,110,150,0.4)';
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + sx * headR * 0.6, ey + headR * 0.3, headR * 0.15, headR * 0.1, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Santa's beard
  if (santa) {
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.moveTo(cx - headR * 0.85, headY + headR * 0.25);
    c.quadraticCurveTo(cx - headR * 0.9, headY + headR * 1.5, cx, headY + headR * 1.65);
    c.quadraticCurveTo(cx + headR * 0.9, headY + headR * 1.5, cx + headR * 0.85, headY + headR * 0.25);
    c.quadraticCurveTo(cx, headY + headR * 0.75, cx - headR * 0.85, headY + headR * 0.25);
    c.fill();
    c.fillStyle = ink;
  }
  c.beginPath();
  const my = ey + headR * 0.42;
  if (mood === 'unsure') {
    c.moveTo(cx - headR * 0.22, my + headR * 0.05);
    c.quadraticCurveTo(cx, my - headR * 0.08, cx + headR * 0.22, my + headR * 0.05);
    c.stroke();
  } else if (mood === 'waiting') {
    c.arc(cx, my - headR * 0.08, headR * 0.2, 0.2 * Math.PI, 0.8 * Math.PI);
    c.stroke();
  } else {
    c.fillStyle = ink;
    c.arc(cx, my - headR * 0.12, headR * (mood === 'delighted' ? 0.3 : 0.24), 0.05 * Math.PI, 0.95 * Math.PI);
    c.closePath();
    c.fill();
  }
  if (bunny) {
    c.fillStyle = '#FF9CB8';
    c.beginPath();
    c.ellipse(cx, headY + headR * 0.22, headR * 0.12, headR * 0.08, 0, 0, Math.PI * 2);
    c.fill();
  }
  if (hat === 'bunny') {
    for (const sx of [-1, 1]) {
      c.save();
      c.translate(cx + sx * headR * 0.45, headY - headR * 0.85);
      c.rotate(sx * 0.15);
      c.fillStyle = bunny ? '#FFFFFF' : '#F4F4F4';
      c.beginPath();
      c.ellipse(0, -headR * 0.55, headR * 0.24, headR * 0.7, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#FFC2D4';
      c.beginPath();
      c.ellipse(0, -headR * 0.55, headR * 0.11, headR * 0.5, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  } else if (hat === 'hearts') {
    c.strokeStyle = '#E0304E';
    c.lineWidth = Math.max(2, headR * 0.1);
    c.beginPath();
    c.arc(cx, headY, headR * 1.02, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    for (const sx of [-1, 1]) {
      const hx = cx + sx * headR * 0.55;
      const hy = headY - headR * 1.55;
      c.beginPath();
      c.moveTo(cx + sx * headR * 0.5, headY - headR * 0.85);
      c.lineTo(hx, hy);
      c.stroke();
      const r = headR * 0.22;
      c.fillStyle = '#FF5C8A';
      c.beginPath();
      c.moveTo(hx, hy + r);
      c.bezierCurveTo(hx - r * 1.4, hy, hx - r * 0.6, hy - r * 1.1, hx, hy - r * 0.4);
      c.bezierCurveTo(hx + r * 0.6, hy - r * 1.1, hx + r * 1.4, hy, hx, hy + r);
      c.fill();
    }
  } else if (hat === 'witch') {
    const top = headY - headR * 0.7;
    c.fillStyle = '#5B3A8C';
    c.beginPath();
    c.ellipse(cx, top, headR * 1.45, headR * 0.28, -0.08, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(cx - headR * 0.75, top);
    c.quadraticCurveTo(cx - headR * 0.1, top - headR * 1.1, cx + headR * 0.6, top - headR * 1.7);
    c.quadraticCurveTo(cx + headR * 0.3, top - headR * 0.9, cx + headR * 0.75, top);
    c.closePath();
    c.fill();
    c.fillStyle = '#FFB52E';
    c.fillRect(cx - headR * 0.72, top - headR * 0.3, headR * 1.44, headR * 0.22);
  }
  if (hat === 'santa') {
    const top = headY - headR * 0.75;
    c.fillStyle = '#D62246';
    c.beginPath();
    c.moveTo(cx - headR * 0.95, top + headR * 0.1);
    c.quadraticCurveTo(cx - headR * 0.3, top - headR * 1.3, cx + headR * 0.9, top - headR * 0.6);
    c.quadraticCurveTo(cx + headR * 0.5, top - headR * 0.3, cx + headR * 0.95, top + headR * 0.1);
    c.closePath();
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.roundRect(cx - headR * 1.05, top - headR * 0.05, headR * 2.1, headR * 0.38, headR * 0.19);
    c.fill();
    c.beginPath();
    c.arc(cx + headR * 0.92, top - headR * 0.6, headR * 0.2, 0, Math.PI * 2);
    c.fill();
  } else if (hat === 'party') {
    c.save();
    c.translate(cx + headR * 0.3, headY - headR * 0.85);
    c.rotate(0.25);
    c.beginPath();
    c.moveTo(0, -headR * 1.1);
    c.lineTo(headR * 0.45, 0);
    c.lineTo(-headR * 0.45, 0);
    c.closePath();
    c.fillStyle = '#4F63D8';
    c.fill();
    c.clip();
    c.fillStyle = '#FFE15C';
    for (let k = 0; k < 4; k++) c.fillRect(-headR, -headR + k * headR * 0.3, headR * 2, headR * 0.1);
    c.restore();
    c.fillStyle = '#FF8BD1';
    c.beginPath();
    c.arc(cx + headR * 0.3 + Math.sin(0.25) * headR * 1.1, headY - headR * 0.85 - Math.cos(0.25) * headR * 1.1, headR * 0.15, 0, Math.PI * 2);
    c.fill();
  }
}

/** A finished-looking pop that shows exactly what the order asks for. */
export function orderPreview(order: Order): Draft {
  const spots: [number, number][] = [
    [0.36, 0.3],
    [0.62, 0.4],
    [0.42, 0.58],
    [0.6, 0.22],
    [0.38, 0.72],
    [0.62, 0.66],
    [0.5, 0.5],
    [0.5, 0.15],
  ].filter(([x, y]) => insideSilhouette(order.mouldId, x, y)) as [number, number][];
  const toppings: PlacedTopping[] = [];
  let k = 0;
  for (const id of order.toppingIds) {
    if (item(id).category === 'face') {
      const y = id.startsWith('face') ? 0.42 : 0.2; // hats, horns and ears go on top
      toppings.push({ id, x: 0.5, y, scale: 0.9, rot: 0 });
    } else {
      for (let n = 0; n < 2; n++) {
        const [x, y] = spots[k++ % Math.max(1, spots.length)] ?? [0.5, 0.5];
        toppings.push({ id, x, y, scale: 1, rot: (k * 73) % 360 });
      }
    }
  }
  return {
    ...createDraft({ id: `preview-${order.id}`, mode: 'order', mouldId: order.mouldId }),
    layers: order.layers.map((l) => ({ ...l })),
    coatingId: order.coatingId,
    coverage: order.coverage,
    toppings,
    stage: 'result',
  };
}

export function coatingText(order: { coverage: string; coatingId: string | null }): string {
  if (order.coverage === 'none' || !order.coatingId) return 'No coating';
  return `${order.coverage === 'half' ? 'Half dip' : 'Full dip'} · ${item(order.coatingId).name}`;
}

export function moodFor(stars: number): Mood {
  return stars >= 3 ? 'delighted' : stars === 2 ? 'happy' : 'unsure';
}

/** The Halloween ghost: a friendly sheet that bobs about. */
function drawGhostCustomer(c: C, b: Box, mood: Mood, t: number, still: boolean) {
  const bob = still ? 0 : Math.sin(t * 2) * 6;
  const cx = b.x + b.w / 2;
  const w = Math.min(b.w * 0.8, b.h * 0.55);
  const top = b.y + b.h * 0.05 + bob;
  const h = b.h * 0.85;
  c.fillStyle = 'rgba(255,255,255,0.96)';
  c.beginPath();
  c.moveTo(cx - w / 2, top + h);
  c.lineTo(cx - w / 2, top + w / 2);
  c.arc(cx, top + w / 2, w / 2, Math.PI, 0);
  c.lineTo(cx + w / 2, top + h);
  for (let k = 0; k < 4; k++) {
    const x0 = cx + w / 2 - (k * w) / 4;
    c.quadraticCurveTo(x0 - w / 16, top + h - 14, x0 - w / 8, top + h);
    c.quadraticCurveTo(x0 - (w * 3) / 16, top + h + 14, x0 - w / 4, top + h);
  }
  c.closePath();
  c.fill();
  c.fillStyle = '#33223F';
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + sx * w * 0.17, top + w * 0.45, w * 0.07, w * 0.1, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  if (mood === 'unsure') c.ellipse(cx, top + w * 0.72, w * 0.06, w * 0.05, 0, 0, Math.PI * 2);
  else c.arc(cx, top + w * 0.66, w * 0.12, 0.1 * Math.PI, 0.9 * Math.PI);
  c.fill();
  c.fillStyle = 'rgba(255,110,150,0.4)';
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.ellipse(cx + sx * w * 0.3, top + w * 0.62, w * 0.07, w * 0.045, 0, 0, Math.PI * 2);
    c.fill();
  }
}
