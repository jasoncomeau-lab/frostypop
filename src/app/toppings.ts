// Drawings for every topping, face and sticker. Each draws centred on 0,0.
// Toppings use a unit `s` about one-eighth of the pop's width;
// faces and stickers use `s` about half the pop's width.

import { item, type PlacedTopping } from '../engine/index.ts';
import type { Box } from './draw.ts';

type C = CanvasRenderingContext2D;

const INK = '#33223F';
const RAINBOW = ['#F0527E', '#FF8A2B', '#FFE15C', '#8BD14E', '#4F63D8', '#9B59D0'];

function rnd(n: number): number {
  const s = Math.sin(n * 91.345 + 47.853) * 43758.5453;
  return s - Math.floor(s);
}

function star(c: C, r: number, inner = 0.45) {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 === 0 ? r : r * inner;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    if (k === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  c.closePath();
}

function heart(c: C, x: number, y: number, r: number) {
  c.beginPath();
  c.moveTo(x, y + r * 0.9);
  c.bezierCurveTo(x - r * 1.4, y - r * 0.1, x - r * 0.6, y - r * 1.2, x, y - r * 0.4);
  c.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 1.4, y - r * 0.1, x, y + r * 0.9);
  c.closePath();
}

function eye(c: C, x: number, y: number, r: number) {
  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(x, y, r * 0.85, r, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#FFFFFF';
  c.beginPath();
  c.arc(x + r * 0.3, y - r * 0.35, r * 0.32, 0, Math.PI * 2);
  c.fill();
}

function smile(c: C, s: number, open = false) {
  c.strokeStyle = INK;
  c.lineWidth = Math.max(2, s * 0.045);
  c.lineCap = 'round';
  c.beginPath();
  c.arc(0, s * 0.06, s * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
  if (open) {
    c.closePath();
    c.fillStyle = INK;
    c.fill();
  }
  c.stroke();
}

function cheeks(c: C, s: number) {
  c.fillStyle = 'rgba(255,110,150,0.45)';
  for (const sx of [-1, 1]) {
    c.beginPath();
    c.ellipse(sx * s * 0.33, s * 0.1, s * 0.08, s * 0.055, 0, 0, Math.PI * 2);
    c.fill();
  }
}

const DRAW: Record<string, (c: C, s: number, i: number) => void> = {
  // ---------- toppings ----------
  'rainbow-sprinkles'(c, s, i) {
    c.lineCap = 'round';
    c.lineWidth = s * 0.12;
    for (let k = 0; k < 7; k++) {
      const a = rnd(i * 13 + k) * Math.PI * 2;
      const d = rnd(i * 7 + k * 3) * s * 0.6;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const t = rnd(i + k * 11) * Math.PI;
      c.strokeStyle = RAINBOW[(k + i) % RAINBOW.length];
      c.beginPath();
      c.moveTo(x - Math.cos(t) * s * 0.16, y - Math.sin(t) * s * 0.16);
      c.lineTo(x + Math.cos(t) * s * 0.16, y + Math.sin(t) * s * 0.16);
      c.stroke();
    }
  },
  'choc-chips'(c, s, i) {
    for (let k = 0; k < 3; k++) {
      const x = (rnd(i * 5 + k) - 0.5) * s * 0.9;
      const y = (rnd(i * 9 + k) - 0.5) * s * 0.9;
      c.fillStyle = '#5A3420';
      c.beginPath();
      c.moveTo(x, y - s * 0.2);
      c.quadraticCurveTo(x + s * 0.2, y + s * 0.12, x, y + s * 0.13);
      c.quadraticCurveTo(x - s * 0.2, y + s * 0.12, x, y - s * 0.2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)';
      c.fillRect(x - s * 0.04, y - s * 0.05, s * 0.04, s * 0.08);
    }
  },
  coconut(c, s, i) {
    c.strokeStyle = 'rgba(51,34,63,0.25)';
    c.lineWidth = 1;
    for (let k = 0; k < 4; k++) {
      c.save();
      c.translate((rnd(i * 3 + k) - 0.5) * s, (rnd(i * 4 + k) - 0.5) * s);
      c.rotate(rnd(i + k) * Math.PI);
      c.fillStyle = '#FFFFFF';
      c.beginPath();
      c.roundRect(-s * 0.17, -s * 0.05, s * 0.34, s * 0.1, s * 0.05);
      c.fill();
      c.stroke();
      c.restore();
    }
  },
  'candy-stars'(c, s, i) {
    star(c, s * 0.42);
    c.fillStyle = i % 2 ? '#FF8BD1' : '#FFB52E';
    c.fill();
    c.strokeStyle = 'rgba(138,90,0,0.6)';
    c.lineWidth = 1.2;
    c.stroke();
  },
  'candy-hearts'(c, s) {
    heart(c, 0, 0, s * 0.36);
    c.fillStyle = '#FF5C8A';
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)';
    c.beginPath();
    c.arc(-s * 0.12, -s * 0.12, s * 0.06, 0, Math.PI * 2);
    c.fill();
  },
  marshmallows(c, s, i) {
    const cols = ['#FFE4EE', '#FFFFFF', '#E4F3FF'];
    c.strokeStyle = 'rgba(51,34,63,0.2)';
    c.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      const x = (rnd(i * 2 + k) - 0.5) * s * 0.8;
      const y = (rnd(i * 6 + k) - 0.5) * s * 0.8;
      c.fillStyle = cols[(k + i) % 3];
      c.beginPath();
      c.roundRect(x - s * 0.15, y - s * 0.13, s * 0.3, s * 0.26, s * 0.08);
      c.fill();
      c.stroke();
    }
  },
  'gummy-bears'(c, s, i) {
    const col = ['#FF8A2B', '#E0304E', '#7CC63F', '#FFD23F'][i % 4];
    c.fillStyle = col;
    c.globalAlpha = 0.92;
    c.beginPath();
    c.ellipse(0, s * 0.12, s * 0.2, s * 0.24, 0, 0, Math.PI * 2);
    c.arc(0, -s * 0.2, s * 0.15, 0, Math.PI * 2);
    c.arc(-s * 0.12, -s * 0.32, s * 0.06, 0, Math.PI * 2);
    c.arc(s * 0.12, -s * 0.32, s * 0.06, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(255,255,255,0.45)';
    c.beginPath();
    c.arc(-s * 0.06, -s * 0.24, s * 0.04, 0, Math.PI * 2);
    c.fill();
  },
  'silver-pearls'(c, s, i) {
    for (let k = 0; k < 5; k++) {
      const x = (rnd(i * 8 + k) - 0.5) * s;
      const y = (rnd(i * 2 + k * 5) - 0.5) * s;
      const g = c.createRadialGradient(x - s * 0.03, y - s * 0.03, 0, x, y, s * 0.09);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, '#AEB6C6');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, s * 0.09, 0, Math.PI * 2);
      c.fill();
    }
  },
  'biscuit-crumbs'(c, s, i) {
    for (let k = 0; k < 6; k++) {
      c.fillStyle = k % 2 ? '#D9A15E' : '#B97D3E';
      const x = (rnd(i * 4 + k) - 0.5) * s;
      const y = (rnd(i * 3 + k * 7) - 0.5) * s;
      c.beginPath();
      c.ellipse(x, y, s * (0.06 + rnd(k) * 0.06), s * 0.06, rnd(i + k) * 3, 0, Math.PI * 2);
      c.fill();
    }
  },

  'mini-candy-canes'(c, s, i) {
    for (let k = 0; k < 2; k++) {
      c.save();
      c.translate((k - 0.5) * s * 0.45, (rnd(i + k) - 0.5) * s * 0.3);
      c.rotate((rnd(i * 3 + k) - 0.5) * 1.2);
      const path = () => {
        c.beginPath();
        c.moveTo(0, s * 0.3);
        c.lineTo(0, -s * 0.1);
        c.arc(-s * 0.1, -s * 0.1, s * 0.1, 0, Math.PI, true);
      };
      c.lineCap = 'round';
      c.lineWidth = s * 0.13;
      c.strokeStyle = '#FFFFFF';
      path();
      c.stroke();
      c.setLineDash([s * 0.07, s * 0.07]);
      c.strokeStyle = '#D62246';
      path();
      c.stroke();
      c.setLineDash([]);
      c.restore();
    }
  },
  holly(c, s) {
    c.fillStyle = '#2F8F4E';
    for (const a of [-0.5, 0.5]) {
      c.save();
      c.rotate(a);
      c.beginPath();
      c.ellipse(0, -s * 0.22, s * 0.12, s * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1F6B38';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -s * 0.42);
      c.stroke();
      c.restore();
    }
    c.fillStyle = '#D62246';
    for (const [x, y] of [
      [-s * 0.07, s * 0.02],
      [s * 0.07, s * 0.02],
      [0, s * 0.12],
    ]) {
      c.beginPath();
      c.arc(x, y, s * 0.08, 0, Math.PI * 2);
      c.fill();
    }
  },
  'snowflake-sprinkles'(c, s, i) {
    c.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const x = (rnd(i * 4 + k) - 0.5) * s;
      const y = (rnd(i * 6 + k * 3) - 0.5) * s;
      const arm = s * (0.08 + rnd(k + i) * 0.05);
      for (const [col, w] of [
        ['#7FC4EE', 3],
        ['#FFFFFF', 1.6],
      ] as const) {
        c.strokeStyle = col;
        c.lineWidth = w;
        for (let a = 0; a < 3; a++) {
          const ang = (a * Math.PI) / 3;
          c.beginPath();
          c.moveTo(x - Math.cos(ang) * arm, y - Math.sin(ang) * arm);
          c.lineTo(x + Math.cos(ang) * arm, y + Math.sin(ang) * arm);
          c.stroke();
        }
      }
    }
  },
  confetti(c, s, i) {
    for (let k = 0; k < 8; k++) {
      c.save();
      c.translate((rnd(i * 5 + k) - 0.5) * s, (rnd(i * 2 + k * 9) - 0.5) * s);
      c.rotate(rnd(i + k * 4) * Math.PI);
      c.fillStyle = RAINBOW[(k + i) % RAINBOW.length];
      if (k % 2) c.fillRect(-s * 0.06, -s * 0.035, s * 0.12, s * 0.07);
      else {
        c.beginPath();
        c.arc(0, 0, s * 0.05, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }
  },

  'heart-sprinkles'(c, s, i) {
    const cols = ['#FF5C8A', '#E0304E', '#FF9CB8', '#FFFFFF'];
    for (let k = 0; k < 6; k++) {
      heart(c, (rnd(i * 3 + k) - 0.5) * s, (rnd(i * 7 + k * 2) - 0.5) * s, s * 0.11);
      c.fillStyle = cols[(k + i) % cols.length];
      c.fill();
    }
  },
  'mini-eggs'(c, s, i) {
    const cols = ['#BFE3FF', '#FFC2D4', '#FFF0A8', '#C9F0C0', '#E0CCFF'];
    for (let k = 0; k < 3; k++) {
      const x = (rnd(i * 5 + k) - 0.5) * s * 0.8;
      const y = (rnd(i * 2 + k * 5) - 0.5) * s * 0.8;
      c.fillStyle = cols[(k + i) % cols.length];
      c.beginPath();
      c.ellipse(x, y, s * 0.12, s * 0.16, rnd(k + i) - 0.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(122,74,46,0.5)';
      for (let d = 0; d < 3; d++) c.fillRect(x + (rnd(k * 9 + d) - 0.5) * s * 0.14, y + (rnd(k * 4 + d) - 0.5) * s * 0.2, 1.6, 1.6);
    }
  },
  'candy-corn'(c, s, i) {
    for (let k = 0; k < 2; k++) {
      c.save();
      c.translate((k - 0.5) * s * 0.45, (rnd(i + k) - 0.5) * s * 0.3);
      c.rotate((rnd(i * 3 + k) - 0.5) * 1.4);
      const w = s * 0.2;
      const hh = s * 0.32;
      c.beginPath();
      c.moveTo(0, -hh);
      c.lineTo(w, hh * 0.6);
      c.quadraticCurveTo(0, hh * 0.85, -w, hh * 0.6);
      c.closePath();
      c.save();
      c.clip();
      c.fillStyle = '#FFFFFF';
      c.fillRect(-w, -hh, w * 2, hh * 2);
      c.fillStyle = '#FF8A2B';
      c.fillRect(-w, -hh * 0.2, w * 2, hh * 0.55);
      c.fillStyle = '#FFD23F';
      c.fillRect(-w, hh * 0.35, w * 2, hh);
      c.restore();
      c.restore();
    }
  },
  'spider-sprinkles'(c, s, i) {
    c.strokeStyle = '#33223F';
    c.fillStyle = '#33223F';
    c.lineWidth = 1.2;
    for (let k = 0; k < 2; k++) {
      const x = (rnd(i * 6 + k) - 0.5) * s * 0.8;
      const y = (rnd(i * 4 + k * 3) - 0.5) * s * 0.8;
      for (const sx of [-1, 1]) {
        for (let l = 0; l < 3; l++) {
          c.beginPath();
          c.moveTo(x, y);
          c.quadraticCurveTo(x + sx * s * 0.1, y - s * 0.08 + l * s * 0.06, x + sx * s * 0.17, y - s * 0.02 + l * s * 0.08);
          c.stroke();
        }
      }
      c.beginPath();
      c.arc(x, y, s * 0.07, 0, Math.PI * 2);
      c.fill();
    }
  },

  'gold-leaf'(c, s, i) {
    for (let k = 0; k < 3; k++) {
      c.save();
      c.translate((rnd(i * 4 + k) - 0.5) * s * 0.9, (rnd(i * 8 + k) - 0.5) * s * 0.9);
      c.rotate(rnd(i + k * 3) * Math.PI);
      const g = c.createLinearGradient(-s * 0.15, -s * 0.1, s * 0.15, s * 0.1);
      g.addColorStop(0, '#C9922A');
      g.addColorStop(0.5, '#FFF0A8');
      g.addColorStop(1, '#D9A62E');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-s * 0.16, -s * 0.04);
      c.lineTo(-s * 0.05, -s * 0.13);
      c.lineTo(s * 0.12, -s * 0.08);
      c.lineTo(s * 0.17, s * 0.05);
      c.lineTo(s * 0.02, s * 0.12);
      c.lineTo(-s * 0.12, s * 0.08);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(130,82,8,0.75)';
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }
  },
  'diamond-sprinkles'(c, s, i) {
    for (let k = 0; k < 4; k++) {
      const x = (rnd(i * 6 + k) - 0.5) * s;
      const y = (rnd(i * 9 + k * 2) - 0.5) * s;
      const d = s * (0.07 + rnd(k + i) * 0.04);
      c.fillStyle = k % 2 ? '#9BDCFF' : '#E4F7FF';
      c.strokeStyle = '#2F86C0';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x, y - d * 1.3);
      c.lineTo(x + d, y);
      c.lineTo(x, y + d * 1.3);
      c.lineTo(x - d, y);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // a twinkle
    c.strokeStyle = '#2F86C0';
    c.lineWidth = 1.5;
    const tx = (rnd(i + 99) - 0.5) * s * 0.6;
    const ty = (rnd(i + 77) - 0.5) * s * 0.6;
    c.beginPath();
    c.moveTo(tx - s * 0.08, ty);
    c.lineTo(tx + s * 0.08, ty);
    c.moveTo(tx, ty - s * 0.08);
    c.lineTo(tx, ty + s * 0.08);
    c.stroke();
  },

  // ---------- faces ----------
  'face-happy'(c, s) {
    eye(c, -s * 0.2, -s * 0.08, s * 0.075);
    eye(c, s * 0.2, -s * 0.08, s * 0.075);
    cheeks(c, s);
    smile(c, s);
  },
  'face-wink'(c, s) {
    eye(c, -s * 0.2, -s * 0.08, s * 0.075);
    c.strokeStyle = INK;
    c.lineWidth = Math.max(2, s * 0.045);
    c.lineCap = 'round';
    c.beginPath();
    c.arc(s * 0.2, -s * 0.04, s * 0.07, 1.15 * Math.PI, 1.85 * Math.PI);
    c.stroke();
    cheeks(c, s);
    smile(c, s);
  },
  'face-hearts'(c, s) {
    for (const sx of [-1, 1]) {
      heart(c, sx * s * 0.2, -s * 0.08, s * 0.1);
      c.fillStyle = '#E0304E';
      c.fill();
    }
    cheeks(c, s);
    smile(c, s, true);
  },
  'face-silly'(c, s) {
    eye(c, -s * 0.2, -s * 0.1, s * 0.075);
    eye(c, s * 0.2, -s * 0.1, s * 0.075);
    smile(c, s, true);
    c.fillStyle = '#FF6E96';
    c.beginPath();
    c.ellipse(s * 0.03, s * 0.2, s * 0.08, s * 0.1, 0, 0, Math.PI * 2);
    c.fill();
  },
  'face-sleepy'(c, s) {
    c.strokeStyle = INK;
    c.lineWidth = Math.max(2, s * 0.045);
    c.lineCap = 'round';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc(sx * s * 0.2, -s * 0.1, s * 0.07, 0.15 * Math.PI, 0.85 * Math.PI);
      c.stroke();
    }
    c.beginPath();
    c.ellipse(0, s * 0.12, s * 0.05, s * 0.06, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = INK;
    c.font = `800 ${Math.round(s * 0.18)}px Nunito, sans-serif`;
    c.fillText('z', s * 0.3, -s * 0.25);
    c.font = `800 ${Math.round(s * 0.13)}px Nunito, sans-serif`;
    c.fillText('z', s * 0.42, -s * 0.36);
    cheeks(c, s);
  },
  'face-sunglasses'(c, s) {
    c.fillStyle = '#1E1426';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.roundRect(sx * s * 0.2 - s * 0.14, -s * 0.17, s * 0.28, s * 0.17, s * 0.07);
      c.fill();
    }
    c.fillRect(-s * 0.07, -s * 0.13, s * 0.14, s * 0.035);
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillRect(-s * 0.3, -s * 0.14, s * 0.06, s * 0.04);
    smile(c, s);
  },
  'cat-ears'(c, s) {
    for (const sx of [-1, 1]) {
      c.save();
      c.translate(sx * s * 0.28, -s * 0.12);
      c.rotate(sx * 0.25);
      c.fillStyle = '#FF9CB8';
      c.strokeStyle = INK;
      c.lineWidth = Math.max(1.5, s * 0.03);
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(-s * 0.14, s * 0.08);
      c.lineTo(0, -s * 0.2);
      c.lineTo(s * 0.14, s * 0.08);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#FFE4EE';
      c.beginPath();
      c.moveTo(-s * 0.07, s * 0.04);
      c.lineTo(0, -s * 0.1);
      c.lineTo(s * 0.07, s * 0.04);
      c.closePath();
      c.fill();
      c.restore();
    }
  },
  bow(c, s) {
    c.fillStyle = '#E0304E';
    c.strokeStyle = '#8E1840';
    c.lineWidth = Math.max(1.5, s * 0.025);
    c.lineJoin = 'round';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(sx * s * 0.2, -s * 0.2, sx * s * 0.28, -s * 0.06);
      c.quadraticCurveTo(sx * s * 0.3, s * 0.12, 0, 0);
      c.fill();
      c.stroke();
    }
    c.beginPath();
    c.arc(0, -s * 0.01, s * 0.06, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  },
  'party-hat'(c, s) {
    c.save();
    c.beginPath();
    c.moveTo(0, -s * 0.42);
    c.lineTo(s * 0.2, s * 0.06);
    c.lineTo(-s * 0.2, s * 0.06);
    c.closePath();
    c.fillStyle = '#4F63D8';
    c.fill();
    c.clip();
    c.fillStyle = '#FFE15C';
    for (let k = 0; k < 4; k++) c.fillRect(-s * 0.3, -s * 0.3 + k * s * 0.11, s * 0.6, s * 0.04);
    c.restore();
    c.fillStyle = '#FF8BD1';
    c.beginPath();
    c.arc(0, -s * 0.43, s * 0.06, 0, Math.PI * 2);
    c.fill();
  },
  'santa-hat'(c, s) {
    c.fillStyle = '#D62246';
    c.beginPath();
    c.moveTo(-s * 0.26, s * 0.02);
    c.quadraticCurveTo(-s * 0.18, -s * 0.38, s * 0.1, -s * 0.42);
    c.quadraticCurveTo(s * 0.32, -s * 0.44, s * 0.36, -s * 0.22);
    c.quadraticCurveTo(s * 0.2, -s * 0.3, s * 0.26, s * 0.02);
    c.closePath();
    c.fill();
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.roundRect(-s * 0.32, -s * 0.04, s * 0.64, s * 0.13, s * 0.065);
    c.fill();
    c.beginPath();
    c.arc(s * 0.36, -s * 0.2, s * 0.07, 0, Math.PI * 2);
    c.fill();
  },
  antlers(c, s) {
    c.strokeStyle = '#8A5A3B';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = Math.max(2.5, s * 0.06);
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * s * 0.14, s * 0.05);
      c.quadraticCurveTo(sx * s * 0.2, -s * 0.2, sx * s * 0.34, -s * 0.38);
      c.moveTo(sx * s * 0.2, -s * 0.14);
      c.lineTo(sx * s * 0.36, -s * 0.18);
      c.moveTo(sx * s * 0.26, -s * 0.28);
      c.lineTo(sx * s * 0.2, -s * 0.42);
      c.stroke();
    }
  },
  bauble(c, s) {
    const g = c.createRadialGradient(-s * 0.07, -s * 0.05, s * 0.02, 0, 0, s * 0.22);
    g.addColorStop(0, '#9AB2FF');
    g.addColorStop(1, '#3A4FC2');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, s * 0.04, s * 0.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#E8C24A';
    c.fillRect(-s * 0.06, -s * 0.2, s * 0.12, s * 0.07);
    c.strokeStyle = '#E8C24A';
    c.lineWidth = Math.max(1.5, s * 0.025);
    c.beginPath();
    c.arc(0, -s * 0.24, s * 0.04, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = Math.max(1.5, s * 0.03);
    c.beginPath();
    c.arc(0, s * 0.04, s * 0.14, 1.1 * Math.PI, 1.4 * Math.PI);
    c.stroke();
  },
  crown(c, s) {
    c.fillStyle = '#E8C24A';
    c.strokeStyle = '#A9821E';
    c.lineWidth = Math.max(1.5, s * 0.025);
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-s * 0.28, s * 0.08);
    c.lineTo(-s * 0.3, -s * 0.2);
    c.lineTo(-s * 0.14, -s * 0.06);
    c.lineTo(0, -s * 0.28);
    c.lineTo(s * 0.14, -s * 0.06);
    c.lineTo(s * 0.3, -s * 0.2);
    c.lineTo(s * 0.28, s * 0.08);
    c.closePath();
    c.fill();
    c.stroke();
    for (const [x, col] of [
      [-s * 0.15, '#E0304E'],
      [0, '#4F63D8'],
      [s * 0.15, '#3FA66B'],
    ] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, s * 0.01, s * 0.04, 0, Math.PI * 2);
      c.fill();
    }
  },
  'face-kiss'(c, s) {
    c.strokeStyle = INK;
    c.lineWidth = Math.max(2, s * 0.045);
    c.lineCap = 'round';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.arc(sx * s * 0.2, -s * 0.08, s * 0.07, 1.15 * Math.PI, 1.85 * Math.PI);
      c.stroke();
    }
    cheeks(c, s);
    c.beginPath();
    c.arc(-s * 0.01, s * 0.08, s * 0.05, -0.5 * Math.PI, 0.5 * Math.PI);
    c.arc(-s * 0.01, s * 0.18, s * 0.05, -0.5 * Math.PI, 0.5 * Math.PI);
    c.stroke();
    heart(c, s * 0.2, s * 0.08, s * 0.06);
    c.fillStyle = '#E0304E';
    c.fill();
  },
  'bunny-ears'(c, s) {
    for (const sx of [-1, 1]) {
      c.save();
      c.translate(sx * s * 0.14, -s * 0.05);
      c.rotate(sx * 0.18);
      c.fillStyle = '#FFFFFF';
      c.strokeStyle = 'rgba(51,34,63,0.35)';
      c.lineWidth = Math.max(1.5, s * 0.02);
      c.beginPath();
      c.ellipse(0, -s * 0.22, s * 0.09, s * 0.24, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = '#FFC2D4';
      c.beginPath();
      c.ellipse(0, -s * 0.22, s * 0.045, s * 0.17, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  },
  chick(c, s) {
    c.fillStyle = '#FFD23F';
    c.beginPath();
    c.arc(0, 0, s * 0.2, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(-s * 0.02, -s * 0.21, s * 0.04, s * 0.06, -0.4, 0, Math.PI * 2);
    c.fill();
    eye(c, -s * 0.07, -s * 0.03, s * 0.03);
    eye(c, s * 0.07, -s * 0.03, s * 0.03);
    c.fillStyle = '#FF8A2B';
    c.beginPath();
    c.moveTo(-s * 0.04, s * 0.03);
    c.lineTo(s * 0.04, s * 0.03);
    c.lineTo(0, s * 0.09);
    c.closePath();
    c.fill();
  },
  ghost(c, s) {
    c.fillStyle = '#FFFFFF';
    c.strokeStyle = 'rgba(51,34,63,0.3)';
    c.lineWidth = Math.max(1.5, s * 0.02);
    c.beginPath();
    c.moveTo(-s * 0.18, s * 0.2);
    c.lineTo(-s * 0.18, -s * 0.05);
    c.arc(0, -s * 0.05, s * 0.18, Math.PI, 0);
    c.lineTo(s * 0.18, s * 0.2);
    for (let k = 0; k < 3; k++) {
      const x0 = s * 0.18 - k * s * 0.12;
      c.quadraticCurveTo(x0 - s * 0.03, s * 0.13, x0 - s * 0.06, s * 0.2);
      c.quadraticCurveTo(x0 - s * 0.09, s * 0.27, x0 - s * 0.12, s * 0.2);
    }
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = INK;
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.ellipse(sx * s * 0.06, -s * 0.05, s * 0.03, s * 0.045, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.ellipse(0, s * 0.05, s * 0.035, s * 0.045, 0, 0, Math.PI * 2);
    c.fill();
  },
  'face-vampire'(c, s) {
    eye(c, -s * 0.2, -s * 0.08, s * 0.075);
    eye(c, s * 0.2, -s * 0.08, s * 0.075);
    c.strokeStyle = INK;
    c.lineWidth = Math.max(2, s * 0.04);
    c.lineCap = 'round';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * s * 0.3, -s * 0.22);
      c.lineTo(sx * s * 0.1, -s * 0.16);
      c.stroke();
    }
    c.beginPath();
    c.arc(0, s * 0.04, s * 0.15, 0.15 * Math.PI, 0.85 * Math.PI);
    c.stroke();
    c.fillStyle = '#FFFFFF';
    for (const sx of [-1, 1]) {
      c.beginPath();
      c.moveTo(sx * s * 0.08, s * 0.15);
      c.lineTo(sx * s * 0.04, s * 0.15);
      c.lineTo(sx * s * 0.06, s * 0.24);
      c.closePath();
      c.fill();
    }
  },
  'witch-hat'(c, s) {
    c.fillStyle = '#5B3A8C';
    c.beginPath();
    c.ellipse(0, s * 0.04, s * 0.34, s * 0.07, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-s * 0.18, s * 0.03);
    c.quadraticCurveTo(-s * 0.05, -s * 0.2, s * 0.12, -s * 0.46);
    c.quadraticCurveTo(s * 0.06, -s * 0.2, s * 0.18, s * 0.03);
    c.closePath();
    c.fill();
    c.fillStyle = '#FFB52E';
    c.fillRect(-s * 0.17, -s * 0.04, s * 0.34, s * 0.06);
  },
  'face-starstruck'(c, s) {
    for (const sx of [-1, 1]) {
      c.save();
      c.translate(sx * s * 0.2, -s * 0.08);
      star(c, s * 0.1);
      c.fillStyle = '#FFB52E';
      c.fill();
      c.strokeStyle = '#8A5A00';
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }
    cheeks(c, s);
    smile(c, s, true);
  },
  'unicorn-horn'(c, s) {
    // ears
    for (const sx of [-1, 1]) {
      c.fillStyle = '#FFFFFF';
      c.strokeStyle = 'rgba(51,34,63,0.3)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(sx * s * 0.12, s * 0.02);
      c.lineTo(sx * s * 0.24, -s * 0.12);
      c.lineTo(sx * s * 0.27, s * 0.06);
      c.closePath();
      c.fill();
      c.stroke();
    }
    // horn
    const g = c.createLinearGradient(-s * 0.06, 0, s * 0.06, 0);
    g.addColorStop(0, '#E8B830');
    g.addColorStop(0.5, '#FFF0A8');
    g.addColorStop(1, '#D9A62E');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-s * 0.08, s * 0.04);
    c.lineTo(0, -s * 0.42);
    c.lineTo(s * 0.08, s * 0.04);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(169,130,30,0.8)';
    c.lineWidth = 1.2;
    for (let k = 1; k < 4; k++) {
      const y = s * 0.04 - k * s * 0.11;
      const w = s * 0.08 * (1 - k * 0.24);
      c.beginPath();
      c.moveTo(-w, y + s * 0.03);
      c.lineTo(w, y - s * 0.02);
      c.stroke();
    }
    // flower
    c.fillStyle = '#FF9CD0';
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      c.beginPath();
      c.arc(s * 0.13 + Math.cos(a) * s * 0.035, s * 0.0 + Math.sin(a) * s * 0.035, s * 0.03, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#FFE15C';
    c.beginPath();
    c.arc(s * 0.13, 0, s * 0.025, 0, Math.PI * 2);
    c.fill();
  },
  snowflake(c, s) {
    const arm = s * 0.26;
    for (const [col, w] of [
      ['#FFFFFF', s * 0.07],
      ['#7FC4EE', s * 0.035],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = Math.max(1.5, w);
      c.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        c.save();
        c.rotate((k * Math.PI) / 3);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -arm);
        c.moveTo(0, -arm * 0.6);
        c.lineTo(-arm * 0.25, -arm * 0.8);
        c.moveTo(0, -arm * 0.6);
        c.lineTo(arm * 0.25, -arm * 0.8);
        c.stroke();
        c.restore();
      }
    }
  },
};

export const isFace = (id: string) => item(id).category === 'face';

/** Draw one placed topping on a pop drawn in box `r`. */
export function drawTopping(c: C, t: PlacedTopping, r: Box, index: number) {
  const draw = DRAW[t.id];
  if (!draw) return;
  const s = (isFace(t.id) ? r.w * 0.5 : r.w * 0.14) * t.scale;
  c.save();
  c.translate(r.x + t.x * r.w, r.y + t.y * r.h);
  c.rotate((t.rot * Math.PI) / 180);
  draw(c, s, index);
  c.restore();
}

/** Draw a topping or sticker as a tray icon, centred in a w×h canvas. */
export function drawIcon(c: C, id: string, w: number, h: number) {
  const draw = DRAW[id];
  if (!draw) return;
  const s = isFace(id) ? Math.min(w, h) * 0.95 : Math.min(w, h) * 0.75;
  c.save();
  c.translate(w / 2, h / 2 + (isFace(id) ? s * 0.05 : 0));
  if (isFace(id) && id.startsWith('face')) {
    c.fillStyle = '#FFE15C';
    c.beginPath();
    c.arc(0, 0, s * 0.42, 0, Math.PI * 2);
    c.fill();
  }
  draw(c, s, 3);
  c.restore();
}
