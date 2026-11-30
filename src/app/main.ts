// Frosty Pop Studio — screens and input. Game rules live in ../engine.

import * as E from '../engine/index.ts';
import {
  drawBackground,
  drawMould,
  drawPop,
  drawPopStick,
  drawSilhouette,
  drawStick,
  fitPop,
  popRect,
  type Box,
} from './draw.ts';
import { drawIcon } from './toppings.ts';
import { coatingText, drawCustomer, drawShop, moodFor, orderPreview } from './customers.ts';
import { connectCloud, loadSave, persist } from './storage.ts';
import { drawGalleryThumb, drawItemPreview } from './previews.ts';
import * as S from './sfx.ts';

type Screen =
  | 'home'
  | 'counter'
  | 'mould'
  | 'pour'
  | 'freezer'
  | 'decorate'
  | 'result'
  | 'shop'
  | 'gallery'
  | 'settings'
  | 'event';
type ShopTab = E.Category | E.EventId;
type Tab = 'coating' | 'toppings' | 'faces' | 'scene';

const app = document.getElementById('app') as HTMLElement;
const toastEl = document.getElementById('toast') as HTMLElement;
const modalEl = document.getElementById('modal') as HTMLElement;
const systemCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- dates and seasons ----------

const PREVIEW_KEY = 'frosty-preview-date';
/** The next Easter Sunday, for the preview switch. */
function easterPreview(): string {
  const now = new Date();
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const e = E.easterSunday(y);
    if (new Date(e.y, e.m - 1, e.d) >= now) return `${e.y}-${String(e.m).padStart(2, '0')}-${String(e.d).padStart(2, '0')}`;
  }
  return '2027-03-28';
}
function readPreview(): string | null {
  try {
    return localStorage.getItem(PREVIEW_KEY);
  } catch {
    return null;
  }
}
let previewDate: string | null = readPreview();

/** Today, or the grown-up preview date from Settings. */
function today(): Date {
  if (previewDate) {
    const [y, m, d] = previewDate.split('-').map(Number);
    return new Date(y, m - 1, d, 12);
  }
  return new Date();
}
const seasons = () => E.activeEvents(today());
const seasonOn = (id: E.EventId) => seasons().some((a) => a.def.id === id);
const hatToday = () => seasons()[0]?.def.hat ?? null;
/** Seasonal items stay hidden in trays until she has them. */
const shown = (i: E.Item) => !i.event || E.owns(save, i.id);
let save: E.PlayerSave = loadSave();
let reduceMotion = systemCalm || save.settings.reducedMotion;

/** Apply sound, music and motion settings from the save. */
function applySettings() {
  reduceMotion = systemCalm || save.settings.reducedMotion;
  document.documentElement.classList.toggle('calm', reduceMotion);
  S.setSound(save.settings.sound);
  S.setMusicTrack(seasonTrack());
  S.setMusicStyle(save.settings.musicStyle);
  S.setMusic(save.settings.music);
}

/** Christmas and Halloween have their own themes; everything else uses the main one. */
function seasonTrack(): S.Track {
  const ids = seasons().map((a) => a.def.id);
  if (ids.includes('christmas')) return 'christmas';
  if (ids.includes('halloween')) return 'halloween';
  return 'main';
}
const owns = (id: string) => E.owns(save, id);

const st = {
  screen: 'home' as Screen,
  draft: save.activeDraft as E.Draft | null,
  order: save.activeOrder as E.Order | null,
  flavour: 'cherry',
  pouring: false,
  acc: 0,
  hint: '',
  hintUntil: 0,
  stickAnimStart: -1e9,
  freezeStart: 0,
  wipeFadeStart: 0,
  wiped: false,
  unmouldAt: 0,
  tab: 'toppings' as Tab,
  topping: 'rainbow-sprinkles',
  face: 'face-happy',
  coating: 'milk-choc',
  shopTab: 'flavour' as ShopTab,
  eventId: 'christmas' as E.EventId,
  devTaps: 0,
  crumbs: [] as { x: number; y: number; vx: number; vy: number; c: string; life: number }[],
};

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector(sel) as T | null;
const draft = () => st.draft as E.Draft;

// ---------- icons ----------

const ICON = {
  back: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  home: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/></svg>',
  coin: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#FFB52E" stroke="#8A5A00" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="#8A5A00" stroke-width="2"/></svg>',
  lock: '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  soundOn: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  soundOff: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  check: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
  gear: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
  cross: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  star: (on: boolean) =>
    `<svg aria-hidden="true" width="46" height="44" viewBox="0 0 24 23"><path d="M12 1.5l3.1 6.4 7 1-5.1 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7L1.9 8.9l7-1z" fill="${on ? '#FFB52E' : '#E9E3EE'}" stroke="${on ? '#8A5A00' : '#B8B0C2'}" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
};

// ---------- feedback ----------

function haptic(ms = 8) {
  if (!save.settings.haptics) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}

let toastTimer = 0;
function flash(text: string) {
  if ($('#hint')) {
    st.hint = text;
    st.hintUntil = performance.now() + 2600;
    refresh();
    return;
  }
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}

function ask(text: string, yes: string, onYes: () => void) {
  modalEl.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="mq">
    <p id="mq">${text}</p>
    <div class="row2"><button class="soft" id="mNo">Keep it</button><button class="big primary" id="mYes">${yes}</button></div>
  </div>`;
  modalEl.hidden = false;
  const close = () => {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
  };
  (modalEl.querySelector('#mNo') as HTMLElement).onclick = close;
  (modalEl.querySelector('#mYes') as HTMLElement).onclick = () => {
    close();
    onYes();
  };
  (modalEl.querySelector('#mYes') as HTMLElement).focus();
}

/** Write the current pop, order and settings to storage. */
function commit() {
  save = { ...save, activeDraft: st.draft, activeOrder: st.order };
  persist(save);
}

function apply(r: E.Result, sound?: () => void): boolean {
  if (!r.ok) {
    flash(r.reason);
    S.nope();
    return false;
  }
  st.draft = r.draft;
  sound?.();
  commit();
  refresh();
  return true;
}

/** The order this pop is for, if any. */
const currentOrder = (): E.Order | null =>
  st.draft?.mode === 'order' && st.order && st.draft.orderId === st.order.id ? st.order : null;

// ---------- canvas ----------

let cv: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let ro: ResizeObserver | null = null;
let cssW = 0;
let cssH = 0;
let dpr = 1;

function attachCanvas() {
  ro?.disconnect();
  cv = $('#cv') as HTMLCanvasElement | null;
  ctx = cv?.getContext('2d') ?? null;
  if (!cv) return;
  const size = () => {
    if (!cv) return;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cssW = cv.clientWidth;
    cssH = cv.clientHeight;
    cv.width = Math.round(cssW * dpr);
    cv.height = Math.round(cssH * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (st.screen === 'freezer') buildFrost();
  };
  ro = new ResizeObserver(size);
  ro.observe(cv);
  size();
}

// ---------- navigation ----------

function go(screen: Screen) {
  if (st.pouring) stopPour();
  st.screen = screen;
  toastEl.classList.remove('show');
  st.hint = '';
  st.hintUntil = 0;
  modalEl.hidden = true;
  const view = {
    home: viewHome,
    counter: viewCounter,
    mould: viewMould,
    pour: viewPour,
    freezer: viewFreezer,
    decorate: viewDecorate,
    result: viewResult,
    shop: viewShop,
    gallery: viewGallery,
    settings: viewSettings,
    event: viewEvent,
  }[screen];
  app.innerHTML = view();
  app.dataset.screen = screen;
  bind[screen]();
  const strip = $('#orderStrip');
  if (strip) softTap(strip, showOrderCard);
  attachCanvas();
  refresh();
  ($('h1') as HTMLElement | null)?.focus({ preventScroll: true });
}

function screenForDraft(d: E.Draft): Screen {
  switch (d.stage) {
    case 'mould':
      return 'mould';
    case 'pour':
      return 'pour';
    case 'freezing':
    case 'frozen':
      return 'freezer';
    case 'decorate':
      return 'decorate';
    case 'result':
      return 'result';
  }
}

function startNewPop() {
  st.draft = E.createDraft({ id: newId(), mode: 'creative' });
  st.wiped = false;
  commit();
  go('mould');
}

const coinChip = () =>
  `<div class="chip" aria-label="${save.coins} coins">${ICON.coin}<span>${save.coins}</span></div>`;

const header = (title: string, sub: string, left = 'back', right = '<span class="spacer"></span>') => `
  <header class="bar">
    ${
      left === 'back'
        ? `<button class="round" data-act="back" aria-label="Back">${ICON.back}</button>`
        : left === 'home'
          ? `<button class="round" data-act="home" aria-label="Home">${ICON.home}</button>`
          : '<span class="spacer"></span>'
    }
    <div class="ttl"><h1 tabindex="-1">${title}</h1><p>${sub}</p></div>
    ${right}
  </header>`;

/** "Creative Studio" or the order's name, for screen subtitles. */
const modeLabel = () => {
  const o = currentOrder();
  return o ? `Order: ${o.name}` : 'Creative Studio';
};

/** One-line order reminder under the header while crafting an order. */
const orderStrip = () => {
  const o = currentOrder();
  if (!o) return '';
  const layers = o.layers.map((l) => `${E.item(l.flavourId).name} ${l.units}`).join(' → ');
  return `<button class="orderstrip" id="orderStrip" aria-label="Show the order card">
    <b>${E.item(o.mouldId).name}</b><span>${layers} · ${coatingText(o)}</span><em>Card</em>
  </button>`;
};

// ---------- unlocking ----------

/** Offer to buy a locked item, or say how many more coins it needs. */
function offerUnlock(id: string, after: () => void) {
  const it = E.item(id);
  const seasonal = E.canBuySeasonal(id, today());
  if (!seasonal.ok) {
    flash(seasonal.reason);
    S.nope();
    return;
  }
  if (save.coins < it.cost) {
    flash(`${it.name} costs ${it.cost} coins. You need ${it.cost - save.coins} more.`);
    S.nope();
    return;
  }
  ask(`Unlock ${it.name} for ${it.cost} coins?`, 'Unlock', () => buy(id, after));
}

function buy(id: string, after: () => void) {
  const r = E.purchase(save, id, today());
  if (!r.ok) {
    flash(r.reason);
    S.nope();
    return;
  }
  save = r.save;
  commit();
  S.chime();
  haptic(20);
  after();
  flash(`${E.item(id).name} unlocked!`);
}

// ---------- the order card ----------

function orderCardHTML(o: E.Order): string {
  const total = o.layers.length;
  const rows = o.layers
    .map(
      (l, i) => `<li><span class="n">${i + 1}</span><span class="dot" style="background:${E.item(l.flavourId).colour}"></span>
        <span class="nm">${E.item(l.flavourId).name}</span>
        <span class="bar"><i style="width:${l.units}%;background:${E.item(l.flavourId).colour}"></i></span>
        <span class="u">${l.units}</span></li>`,
    )
    .join('');
  const tops = o.toppingIds.length
    ? o.toppingIds.map((id) => E.item(id).name).join(', ')
    : 'No toppings';
  return `<div class="ordercard">
    <canvas class="preview" data-preview aria-hidden="true"></canvas>
    <div class="facts">
      <p class="oname">${o.name}${o.expert ? ' <span class="xp">Expert</span>' : ''}</p>
      <p><b>${E.item(o.mouldId).name}</b> mould · pour in this order${total > 1 ? ', 1 first' : ''}</p>
      <ol class="layers">${rows}</ol>
      <p>${coatingText(o)}</p>
      <p>${tops}</p>
      <p class="tol">Each layer within ${o.expert ? 5 : 10} of its amount</p>
      ${o.bonus ? `<p class="bonus">${o.event === 'birthday' ? 'Birthday' : 'Holiday'} bonus: +${o.bonus} coins</p>` : ''}
    </div>
  </div>`;
}

function drawPreviews(root: ParentNode, o: E.Order) {
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-preview]').forEach((c) => {
    const w = c.clientWidth;
    const h = c.clientHeight;
    c.width = w * dpr;
    c.height = h * dpr;
    const x = c.getContext('2d');
    if (!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const d = orderPreview(o);
    drawPop(x, popRect(d.mouldId, { x: 0, y: 2, w, h: h - 4 }, 0.8), d);
  });
}

function showOrderCard() {
  const o = currentOrder() ?? st.order;
  if (!o) return;
  modalEl.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Order card">
    ${orderCardHTML(o)}
    <button class="big primary" id="mClose">Got it</button>
  </div>`;
  modalEl.hidden = false;
  (modalEl.querySelector('#mClose') as HTMLElement).onclick = () => {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
  };
  requestAnimationFrame(() => drawPreviews(modalEl, o));
}

// ---------- home ----------

function viewHome() {
  const d = st.draft;
  const inProgress = d !== null && !(d.stage === 'result' && E.isEaten(d));
  const isOrder = d?.mode === 'order';
  return `
    <header class="bar">
      ${coinChip()}
      <button class="round gear" id="settingsBtn" aria-label="${needsBackup() ? 'Settings: time to make a backup code' : 'Settings'}">${ICON.gear}${needsBackup() ? '<i class="nudge"></i>' : ''}</button>
    </header>
    <div class="brand"><h1 tabindex="-1">Frosty Pop<br>Studio</h1><p>Pour it. Freeze it. Make it yours.</p></div>
    <div class="stage"><canvas id="cv" role="img" aria-label="Three ice pops: a layered classic, a cherry and banana rocket, and a candy heart"></canvas></div>
    ${inProgress ? `<button class="big primary" id="playBtn">${isOrder ? 'Continue your order' : 'Continue your pop'}</button>` : ''}
    ${seasons().map(bannerHTML).join('')}
    <div class="row2 modes">
      <button class="big ${inProgress ? 'soft2' : 'primary'}" id="creativeBtn">Creative<small>Make anything</small></button>
      <button class="big dark" id="counterBtn">Orders<small>${save.completedOrders} served</small></button>
    </div>
    <div class="row2">
      <button class="soft" id="galleryBtn">Gallery · ${save.gallery.length}</button>
      <button class="soft" id="shopBtn">Unlock Shop</button>
    </div>
    <p class="build">Version 1.5</p>`;
}

const demoPops: E.Draft[] = [
  {
    ...E.createDraft({ id: 'demo1', mouldId: 'classic', stickId: 'striped' }),
    layers: [
      { flavourId: 'berry', units: 35 },
      { flavourId: 'banana', units: 30 },
      { flavourId: 'apple', units: 35 },
    ],
  },
  {
    ...E.createDraft({ id: 'demo2', mouldId: 'rocket' }),
    layers: [
      { flavourId: 'cherry', units: 50 },
      { flavourId: 'banana', units: 50 },
    ],
  },
  {
    ...E.createDraft({ id: 'demo3', mouldId: 'heart' }),
    layers: [{ flavourId: 'candy', units: 100 }],
  },
];

function drawHome(t: number) {
  if (!ctx) return;
  const c = ctx;
  // seasonal sky: snow, confetti, hearts, petals or leaves, by holiday
  const live = seasons().map((a) => a.def.id);
  if (live.length && !reduceMotion) {
    const SKY: Record<E.EventId, string[]> = {
      christmas: ['#FFFFFF'],
      birthday: ['#F0527E', '#FFC93C', '#4F63D8', '#8BD14E'],
      valentine: ['#FF5C8A', '#FF9CB8', '#E0304E'],
      easter: ['#FFC2D4', '#FFF0A8', '#C9F0C0', '#BFE3FF', '#E0CCFF'],
      halloween: ['#F28A2E', '#9B59D0', '#FFB52E'],
    };
    for (let k = 0; k < 28; k++) {
      const ev = live[k % live.length];
      const cols = SKY[ev];
      const x = (((Math.sin(k * 12.9898) * 43758.5453) % 1) + 1) % 1;
      const y = ((t * (0.04 + (k % 5) * 0.012) + k / 28) % 1) * cssH;
      const px = x * cssW + Math.sin(t + k) * 6;
      c.fillStyle = cols[k % cols.length];
      c.beginPath();
      if (ev === 'christmas') c.arc(px, y, 2 + (k % 3), 0, Math.PI * 2);
      else if (ev === 'valentine') {
        const r = 4 + (k % 3);
        c.moveTo(px, y + r);
        c.bezierCurveTo(px - r * 1.4, y, px - r * 0.6, y - r * 1.1, px, y - r * 0.4);
        c.bezierCurveTo(px + r * 0.6, y - r * 1.1, px + r * 1.4, y, px, y + r);
      } else if (ev === 'easter') c.ellipse(px, y, 3, 4.5, Math.sin(t + k), 0, Math.PI * 2);
      else if (ev === 'halloween') c.ellipse(px, y, 5, 2.5, t + k, 0, Math.PI * 2);
      else c.rect(px, y, 5, 5);
      c.fill();
    }
  }
  const bob = (k: number) => (reduceMotion ? 0 : Math.sin(t * 1.6 + k) * 4);
  const h = cssH * 0.68;
  const spots: [E.Draft, number, number, number][] = [
    [demoPops[0], 0.2, -0.2, 0.82],
    [demoPops[2], 0.8, 0.2, 0.82],
    [demoPops[1], 0.5, 0, 1],
  ];
  c.fillStyle = 'rgba(51,34,63,0.07)';
  c.beginPath();
  c.ellipse(cssW / 2, cssH * 0.93, cssW * 0.42, 10, 0, 0, Math.PI * 2);
  c.fill();
  spots.forEach(([d, fx, rot, sc], k) => {
    const bh = h * sc;
    const r = fitPop(d.mouldId, { x: 0, y: 0, w: cssW * 0.36 * sc, h: bh }, 1, 1);
    c.save();
    c.translate(cssW * fx, cssH * 0.06 + (h - bh) * 0.5 + bob(k));
    c.rotate(rot);
    c.translate(-r.w / 2, 0);
    drawPop(c, { ...r, x: 0, y: 0 }, d);
    c.restore();
  });
}

// ---------- mould ----------

function viewMould() {
  const d = draft();
  const tile = (i: E.Item, kind: 'mould' | 'stick') => {
    const locked = !owns(i.id);
    const picked = kind === 'mould' ? d.mouldId === i.id : d.stickId === i.id;
    return `<button class="tile ${kind}${i.rare ? ' rare' : ''}" data-${kind}="${i.id}" aria-pressed="${picked}" ${locked ? 'aria-disabled="true"' : ''}>
      <canvas data-thumb="${kind}:${i.id}" aria-hidden="true"></canvas>
      <span>${i.name}</span>
      ${locked ? `<em>${ICON.lock}${i.cost}</em>` : ''}
    </button>`;
  };
  return `
    ${header('Pick a mould', `Step 1 of 5 · ${modeLabel()}`)}
    ${orderStrip()}
    <section class="panel"><h2>Mould</h2><div class="tiles four">${E.itemsIn('mould').filter(shown).map((i) => tile(i, 'mould')).join('')}</div></section>
    <section class="panel"><h2>Stick</h2><div class="tiles six">${E.itemsIn('stick').filter(shown).map((i) => tile(i, 'stick')).join('')}</div></section>
    <p class="hint" id="note">${d.layers.length ? 'Your pour is kept. Changing the mould empties it.' : 'Tap a locked one to unlock it with coins.'}</p>
    <button class="big primary" id="goPour">${d.layers.length ? 'Back to pouring' : 'Start pouring'}</button>`;
}

function drawThumbs() {
  app.querySelectorAll<HTMLCanvasElement>('canvas[data-thumb]').forEach((c) => {
    const [kind, id] = (c.dataset.thumb as string).split(':');
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = c.clientWidth;
    const h = c.clientHeight;
    c.width = w * dpr;
    c.height = h * dpr;
    const x = c.getContext('2d');
    if (!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const locked = !owns(id);
    x.globalAlpha = locked ? 0.45 : 1;
    if (kind === 'mould') drawSilhouette(x, id, { x: 0, y: 0, w, h }, locked ? '#B8B0C2' : E.item(id).event || E.item(id).rare ? E.item(id).colour : '#FF8BD1');
    else drawStick(x, id, w / 2, h * 0.08, h * 0.92, Math.min(16, w * 0.3));
  });
}

// ---------- pour ----------

function viewPour() {
  const swatch = (i: E.Item) => {
    const locked = !owns(i.id);
    return `
    <button class="swatch${i.rare ? ' rare' : ''}" data-flavour="${i.id}" aria-pressed="false" ${locked ? 'aria-disabled="true"' : ''}>
      <span class="dot" style="background:${i.colour}">${ICON.check}</span>${i.name}
      ${locked ? `<em>${ICON.lock}${i.cost}</em>` : ''}
    </button>`;
  };
  const flavours = E.itemsIn('flavour').filter(shown);
  const ordered = [...flavours.filter((i) => owns(i.id)), ...flavours.filter((i) => !owns(i.id))];
  return `
    ${header('Pour', `Step 2 of 5 · ${modeLabel()}`)}
    ${orderStrip()}
    <div class="stage card"><canvas id="cv" role="img" aria-label="The mould"></canvas></div>
    <div class="meter">
      <div class="meter-top"><strong id="fillText">0 / 100 filled</strong><span id="layerText">Layer 0 of 4</span></div>
      <div class="track" id="track"></div>
      ${currentOrder() ? '<div class="target" id="target" aria-hidden="true"></div>' : ''}
      <div class="mix" id="mixText"></div>
    </div>
    <div class="swatches">${ordered.map(swatch).join('')}</div>
    <div class="pourrow">
      <button class="big primary" id="pourBtn">Hold to pour</button>
      <button class="plus" id="tapBtn" aria-label="Pour 10">+10</button>
    </div>
    <div class="tools">
      <button class="soft" data-tool="undo">Undo</button>
      <button class="soft" data-tool="reset">Reset</button>
      <button class="soft" data-tool="stick">Stick</button>
      <button class="soft" data-tool="freeze">Freeze</button>
    </div>
    <p class="hint" id="hint" aria-live="polite"></p>`;
}

function startPour() {
  const d = draft();
  const c = E.canPour(d, st.flavour);
  if (!c.ok) {
    flash(c.reason);
    S.nope();
    return false;
  }
  st.pouring = true;
  st.acc = 1; // the first drop lands at once
  S.pourStart();
  refresh();
  return true;
}

function stopPour() {
  if (!st.pouring) return;
  st.pouring = false;
  st.acc = 0;
  S.pourStop();
  commit();
  refresh();
}

function pourTick(dt: number) {
  if (!st.pouring || !st.draft) return;
  st.acc += E.POUR_RATE * dt;
  const whole = Math.floor(st.acc);
  if (whole <= 0) return;
  st.acc -= whole;
  const before = E.totalUnits(st.draft);
  const r = E.pour(st.draft, st.flavour, whole);
  if (!r.ok) {
    stopPour();
    flash(r.reason);
    return;
  }
  st.draft = r.draft;
  const after = E.totalUnits(r.draft);
  if (Math.floor(after / 10) > Math.floor(before / 10)) haptic(6);
  if (E.isFull(r.draft)) {
    stopPour();
    S.clunk();
    haptic(20);
    flash('Full! Now add the stick');
  }
  refresh();
}

function pourHint(d: E.Draft): string {
  const total = E.totalUnits(d);
  if (d.layers.length === 0) return 'Pick a flavour, then hold Pour';
  if (total < E.MOULD_UNITS) {
    const cap = d.layers.length >= E.MAX_LAYERS ? ' · four layers is the most' : '';
    return `${E.MOULD_UNITS - total} more to fill${cap}`;
  }
  if (!d.stickInserted) return 'Full! Add the stick';
  return 'Ready for the freezer';
}

function refreshPour() {
  const d = draft();
  const total = E.totalUnits(d);
  ($('#fillText') as HTMLElement).textContent = `${total} / 100 filled`;
  ($('#layerText') as HTMLElement).textContent = `Layer ${d.layers.length} of ${E.MAX_LAYERS}`;
  ($('#track') as HTMLElement).innerHTML = d.layers
    .map((l) => `<i style="width:${l.units}%;background:${E.item(l.flavourId).colour}"></i>`)
    .join('');
  const mix = d.layers.map((l) => `${E.item(l.flavourId).name} ${l.units}`).join(' · ');
  const o = currentOrder();
  const target = $('#target');
  if (o && target) {
    target.innerHTML =
      '<span>Order</span>' +
      o.layers.map((l) => `<i style="width:${l.units}%;background:${E.item(l.flavourId).colour}"></i>`).join('');
  }
  ($('#mixText') as HTMLElement).textContent =
    mix || (o ? `The order wants ${o.layers.map((l) => `${E.item(l.flavourId).name} ${l.units}`).join(', then ')}` : 'Empty');
  cv?.setAttribute('aria-label', `${E.item(d.mouldId).name} mould, ${total} of 100 filled${mix ? ': ' + mix : ''}`);

  app.querySelectorAll<HTMLElement>('[data-flavour]').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.flavour === st.flavour));
  });
  const canPour = E.canPour(d, st.flavour).ok;
  const pourBtn = $('#pourBtn') as HTMLElement;
  pourBtn.setAttribute('aria-disabled', String(!canPour && !st.pouring));
  pourBtn.textContent = st.pouring ? 'Pouring…' : E.isFull(d) ? 'Full' : 'Hold to pour';
  pourBtn.classList.toggle('held', st.pouring);
  ($('#tapBtn') as HTMLElement).setAttribute('aria-disabled', String(!canPour));

  const tool = (name: string) => $(`[data-tool="${name}"]`) as HTMLElement;
  tool('undo').setAttribute('aria-disabled', String(d.layers.length === 0));
  tool('reset').setAttribute('aria-disabled', String(d.layers.length === 0));
  tool('stick').setAttribute('aria-disabled', String(!E.canInsertStick(d).ok));
  tool('stick').textContent = d.stickInserted ? 'Stick in' : 'Stick';
  const canFreeze = E.canFreeze(d).ok;
  tool('freeze').setAttribute('aria-disabled', String(!canFreeze));
  tool('freeze').classList.toggle('ready', canFreeze);

  const now = performance.now();
  ($('#hint') as HTMLElement).textContent = now < st.hintUntil ? st.hint : pourHint(d);
}

// ---------- freezer ----------

let frost: HTMLCanvasElement | null = null;
let frostCtx: CanvasRenderingContext2D | null = null;
let wipeMoves = 0;
const snow: { x: number; y: number; v: number; r: number }[] = [];

function viewFreezer() {
  return `
    ${header('Freezing…', `Step 3 of 5 · ${modeLabel()}`, 'none')}
    <div class="stage card freezer"><canvas id="cv" role="img" aria-label="The freezer"></canvas></div>
    <div class="progress" aria-hidden="true"><i id="fzBar"></i></div>
    <p class="hint" id="hint" aria-live="polite"></p>
    <div class="row2">
      <button class="soft" id="wipeAll">Wipe for me</button>
      <button class="big primary" id="unmouldBtn">Unmould</button>
    </div>`;
}

function glassBox(): Box {
  const pad = 14;
  return { x: pad + 8, y: pad + 8, w: cssW - (pad + 8) * 2 - 18, h: cssH - (pad + 8) * 2 };
}

function buildFrost() {
  const g = glassBox();
  frost = document.createElement('canvas');
  frost.width = Math.max(8, Math.round(g.w / 4));
  frost.height = Math.max(8, Math.round(g.h / 4));
  frostCtx = frost.getContext('2d', { willReadFrequently: true });
  if (!frostCtx) return;
  const f = frostCtx;
  f.fillStyle = 'rgba(244,251,255,0.96)';
  f.fillRect(0, 0, frost.width, frost.height);
  f.strokeStyle = 'rgba(180,220,240,0.9)';
  f.lineWidth = 0.8;
  for (let k = 0; k < 26; k++) {
    const x = Math.random() * frost.width;
    const y = Math.random() * frost.height;
    const len = 3 + Math.random() * 6;
    for (let a = 0; a < 6; a++) {
      const ang = (a * Math.PI) / 3;
      f.beginPath();
      f.moveTo(x, y);
      f.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      f.stroke();
    }
  }
  if (st.wiped) f.clearRect(0, 0, frost.width, frost.height);
}

function wipeAt(clientX: number, clientY: number) {
  if (!frostCtx || !frost || !cv) return;
  const rect = cv.getBoundingClientRect();
  const g = glassBox();
  const x = ((clientX - rect.left - g.x) / g.w) * frost.width;
  const y = ((clientY - rect.top - g.y) / g.h) * frost.height;
  const r = 9;
  const f = frostCtx;
  f.globalCompositeOperation = 'destination-out';
  const grad = f.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, 'rgba(0,0,0,1)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  f.fillStyle = grad;
  f.beginPath();
  f.arc(x, y, r, 0, Math.PI * 2);
  f.fill();
  f.globalCompositeOperation = 'source-over';
  if (++wipeMoves % 6 === 0) checkWiped();
}

function checkWiped() {
  if (!frostCtx || !frost || st.wiped) return;
  const data = frostCtx.getImageData(0, 0, frost.width, frost.height).data;
  let clear = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 90) clear++;
  if (clear / (data.length / 4) > 0.5) revealPop();
}

function revealPop() {
  if (st.wiped) return;
  st.wiped = true;
  st.wipeFadeStart = performance.now();
  S.pop();
  haptic(15);
  flash('There it is! Tap Unmould');
}

function freezerTick(now: number) {
  const d = st.draft;
  if (!d) return;
  if (d.stage === 'freezing') {
    const p = (now - st.freezeStart) / (E.FREEZE_SECONDS * 1000);
    if (p >= 1) {
      const r = E.finishFreeze(d);
      if (r.ok) {
        st.draft = r.draft;
        commit();
        S.chime();
        haptic(25);
        refresh();
      }
    }
  }
}

function refreshFreezer() {
  const d = draft();
  const freezing = d.stage === 'freezing';
  const p = freezing ? Math.min(1, (performance.now() - st.freezeStart) / (E.FREEZE_SECONDS * 1000)) : 1;
  ($('#fzBar') as HTMLElement).style.width = `${Math.round(p * 100)}%`;
  ($('h1') as HTMLElement).textContent = freezing ? 'Freezing…' : st.wiped ? 'Frozen solid!' : 'Wipe the frost';
  ($('#wipeAll') as HTMLElement).setAttribute('aria-disabled', String(freezing || st.wiped));
  ($('#unmouldBtn') as HTMLElement).setAttribute('aria-disabled', String(freezing || !st.wiped));
  const now = performance.now();
  const hint = freezing
    ? 'Brrr… nearly there'
    : st.wiped
      ? 'Tap Unmould to pop it out'
      : 'Rub the glass to wipe off the frost';
  ($('#hint') as HTMLElement).textContent = now < st.hintUntil ? st.hint : hint;
}

function drawFreezer(t: number, now: number) {
  if (!ctx) return;
  const c = ctx;
  const d = draft();
  const door: Box = { x: 8, y: 8, w: cssW - 16, h: cssH - 16 };
  c.fillStyle = '#9CCFE3';
  c.beginPath();
  c.roundRect(door.x, door.y, door.w, door.h, 26);
  c.fill();
  c.fillStyle = '#7DB8CF';
  c.beginPath();
  c.roundRect(door.x + door.w - 22, door.y + door.h * 0.35, 10, door.h * 0.3, 5);
  c.fill();
  const g = glassBox();
  c.fillStyle = '#EAF8FD';
  c.beginPath();
  c.roundRect(g.x, g.y, g.w, g.h, 18);
  c.fill();

  c.save();
  c.beginPath();
  c.roundRect(g.x, g.y, g.w, g.h, 18);
  c.clip();
  c.strokeStyle = 'rgba(125,184,207,0.5)';
  c.lineWidth = 3;
  for (const fy of [0.33, 0.66]) {
    c.beginPath();
    c.moveTo(g.x, g.y + g.h * fy);
    c.lineTo(g.x + g.w, g.y + g.h * fy);
    c.stroke();
  }
  const freezing = d.stage === 'freezing';
  const p = freezing ? Math.min(1, (now - st.freezeStart) / (E.FREEZE_SECONDS * 1000)) : 1;
  drawMould(c, { x: g.x, y: g.y + g.h * 0.04, w: g.w, h: g.h * 0.92 }, d, {
    t,
    pouringFlavour: null,
    stickProgress: 1,
    frost: freezing ? p : st.wiped ? 0.3 : 1,
    canvasTop: g.y,
  });

  // falling frost while freezing
  if (freezing && !reduceMotion) {
    if (snow.length < 40) snow.push({ x: Math.random() * g.w, y: -4, v: 30 + Math.random() * 50, r: 1 + Math.random() * 2.2 });
    c.fillStyle = 'rgba(255,255,255,0.95)';
    for (const s of snow) {
      s.y += s.v / 60;
      if (s.y > g.h) s.y = -4;
      c.beginPath();
      c.arc(g.x + s.x, g.y + s.y, s.r, 0, Math.PI * 2);
      c.fill();
    }
  }

  // frost on the glass
  if (frost) {
    let alpha = freezing ? p : 1;
    if (st.wiped) alpha = Math.max(0, 1 - (now - st.wipeFadeStart) / 600);
    if (alpha > 0) {
      c.globalAlpha = alpha;
      c.imageSmoothingEnabled = true;
      c.drawImage(frost, g.x, g.y, g.w, g.h);
      c.globalAlpha = 1;
    }
  }
  c.restore();
}

// ---------- decorate ----------

const TABS: [Tab, string][] = [
  ['coating', 'Coating'],
  ['toppings', 'Toppings'],
  ['faces', 'Faces'],
  ['scene', 'Scene'],
];

function viewDecorate() {
  return `
    ${header('Decorate', `Step 4 of 5 · ${modeLabel()}`, 'home')}
    ${orderStrip()}
    <div class="stage card scene"><canvas id="cv" role="img" aria-label="Your pop"></canvas><span class="count" id="count"></span></div>
    <div class="tabs" role="tablist">${TABS.map(
      ([id, label]) => `<button role="tab" class="tab" data-tab="${id}" aria-selected="${st.tab === id}">${label}</button>`,
    ).join('')}</div>
    <div class="tray" id="tray" role="tabpanel"></div>
    <div class="tools3">
      <button class="soft" data-tool="undo">Undo</button>
      <button class="soft" data-tool="clear">Clear</button>
      <button class="big primary" id="finishBtn">${currentOrder() ? 'Serve' : 'Finish'}</button>
    </div>
    <p class="hint" id="hint" aria-live="polite"></p>`;
}

function chip(i: E.Item, kind: string, pressed: boolean, icon: 'canvas' | 'swatch') {
  const locked = !owns(i.id);
  const pic =
    icon === 'canvas'
      ? `<canvas data-icon="${i.id}" aria-hidden="true"></canvas>`
      : `<span class="sw" style="background:${i.colour}"></span>`;
  return `<button class="chipbtn${i.rare ? ' rare' : ''}" data-${kind}="${i.id}" aria-pressed="${pressed}" ${locked ? 'aria-disabled="true"' : ''}>
    ${pic}<span>${i.name}</span>${locked ? `<em>${ICON.lock}${i.cost}</em>` : ''}
  </button>`;
}

function trayHTML(): string {
  const d = draft();
  switch (st.tab) {
    case 'coating':
      return `
        <div class="seg" role="group" aria-label="How much coating">${(['none', 'half', 'full'] as const)
          .map(
            (c) =>
              `<button class="segbtn" data-cover="${c}" aria-pressed="${d.coverage === c}">${c === 'none' ? 'None' : c === 'half' ? 'Half dip' : 'Full dip'}</button>`,
          )
          .join('')}</div>
        <div class="scroller">${E.itemsIn('coating')
          .filter(shown)
          .map((i) => chip(i, 'coat', d.coverage !== 'none' && d.coatingId === i.id, 'swatch'))
          .join('')}</div>`;
    case 'toppings':
      return `<div class="scroller">${E.itemsIn('topping')
          .filter(shown)
        .map((i) => chip(i, 'top', st.topping === i.id, 'canvas'))
        .join('')}</div>`;
    case 'faces':
      return `
        <div class="sizer"><span>Resize the last one</span>
          <button class="round sm" data-size="0.85" aria-label="Smaller">−</button>
          <button class="round sm" data-size="1.18" aria-label="Bigger">+</button>
        </div>
        <div class="scroller">${E.itemsIn('face')
          .filter(shown)
          .map((i) => chip(i, 'face', st.face === i.id, 'canvas'))
          .join('')}</div>`;
    case 'scene':
      return `<div class="scroller">${E.itemsIn('background')
          .filter(shown)
        .map((i) => chip(i, 'bg', d.backgroundId === i.id, 'swatch'))
        .join('')}</div>`;
  }
}

function renderTray() {
  const tray = $('#tray');
  if (!tray) return;
  tray.innerHTML = trayHTML();
  app.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) =>
    b.setAttribute('aria-selected', String(b.dataset.tab === st.tab)),
  );
  const lockedMsg = (id: string) => offerUnlock(id, renderTray);
  tray.querySelectorAll<HTMLElement>('[data-cover]').forEach((b) =>
    softTap(b, () => {
      const cover = b.dataset.cover as E.Coverage;
      if (apply(E.setCoating(draft(), cover === 'none' ? null : st.coating, cover), S.tick)) renderTray();
    }),
  );
  tray.querySelectorAll<HTMLElement>('[data-coat]').forEach((b) =>
    softTap(b, () => {
      const id = b.dataset.coat as string;
      if (!owns(id)) return lockedMsg(id);
      st.coating = id;
      const d = draft();
      if (apply(E.setCoating(d, id, d.coverage === 'none' ? 'half' : d.coverage), S.tick)) renderTray();
    }),
  );
  tray.querySelectorAll<HTMLElement>('[data-top]').forEach((b) =>
    softTap(b, () => {
      const id = b.dataset.top as string;
      if (!owns(id)) return lockedMsg(id);
      st.topping = id;
      S.tick();
      renderTray();
      refresh();
    }),
  );
  tray.querySelectorAll<HTMLElement>('[data-face]').forEach((b) =>
    softTap(b, () => {
      const id = b.dataset.face as string;
      if (!owns(id)) return lockedMsg(id);
      st.face = id;
      S.tick();
      renderTray();
      refresh();
    }),
  );
  tray.querySelectorAll<HTMLElement>('[data-bg]').forEach((b) =>
    softTap(b, () => {
      const id = b.dataset.bg as string;
      if (!owns(id)) return lockedMsg(id);
      if (apply(E.setBackground(draft(), id), S.tick)) renderTray();
    }),
  );
  tray.querySelectorAll<HTMLElement>('[data-size]').forEach((b) =>
    softTap(b, () => {
      const r = E.resizeLastTopping(draft(), Number(b.dataset.size));
      if (!r.ok) return flash('Stick something on first');
      st.draft = r.draft;
      commit();
      S.tick();
      refresh();
    }),
  );
  requestAnimationFrame(() => {
    tray.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach((c) => {
      const w = c.clientWidth;
      const h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      const x = c.getContext('2d');
      if (!x) return;
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.globalAlpha = owns(c.dataset.icon as string) ? 1 : 0.45;
      drawIcon(x, c.dataset.icon as string, w, h);
    });
  });
}

function decorRect(): Box {
  return popRect(draft().mouldId, { x: 0, y: cssH * 0.05, w: cssW, h: cssH * 0.9 }, 0.55);
}

function placeAt(clientX: number, clientY: number) {
  if (!cv) return;
  if (st.tab !== 'toppings' && st.tab !== 'faces') {
    flash('Pick Toppings or Faces, then tap the pop');
    return;
  }
  const rect = cv.getBoundingClientRect();
  const r = decorRect();
  const px = (clientX - rect.left - r.x) / r.w;
  const py = (clientY - rect.top - r.y) / r.h;
  const face = st.tab === 'faces';
  const id = face ? st.face : st.topping;
  const rot = face ? (Math.random() - 0.5) * 16 : Math.random() * 360;
  const res = E.addTopping(draft(), id, px, py, 1, rot);
  if (!res.ok) {
    flash(res.code === 'outside' ? 'Tap on the pop to place it' : res.reason);
    S.nope();
    return;
  }
  st.draft = res.draft;
  commit();
  if (face) S.pop();
  else S.tink();
  haptic(6);
  refresh();
}

function describe(d: E.Draft): string {
  const layers = d.layers.map((l) => `${E.item(l.flavourId).name} ${l.units}`).join(', ');
  const coat =
    d.coverage === 'none' || !d.coatingId
      ? 'no coating'
      : `${d.coverage === 'half' ? 'half dipped in' : 'fully dipped in'} ${E.item(d.coatingId).name.toLowerCase()}`;
  const n = d.toppings.length;
  return `${E.item(d.mouldId).name} pop: ${layers}; ${coat}; ${n} topping${n === 1 ? '' : 's'}`;
}

function refreshDecorate() {
  const d = draft();
  const n = d.toppings.length;
  ($('#count') as HTMLElement).textContent = `${n} / ${E.MAX_TOPPINGS}`;
  ($('[data-tool="undo"]') as HTMLElement).setAttribute('aria-disabled', String(n === 0));
  ($('[data-tool="clear"]') as HTMLElement).setAttribute('aria-disabled', String(n === 0));
  cv?.setAttribute('aria-label', describe(d));
  const hints: Record<Tab, string> = {
    coating:
      d.coverage === 'none' || !d.coatingId
        ? 'Pick Half dip or Full dip'
        : `${d.coverage === 'half' ? 'Half' : 'Fully'} dipped in ${E.item(d.coatingId).name.toLowerCase()}`,
    toppings: n >= E.MAX_TOPPINGS ? 'Twenty is the most. Undo to swap one.' : `Tap the pop to add ${E.item(st.topping).name.toLowerCase()}`,
    faces: n >= E.MAX_TOPPINGS ? 'Twenty is the most. Undo to swap one.' : 'Tap the pop to stick it on. Pinch or use − + to resize.',
    scene: 'Pick a scene for your pop',
  };
  const now = performance.now();
  ($('#hint') as HTMLElement).textContent = now < st.hintUntil ? st.hint : hints[st.tab];
}

function drawSparkles(c: CanvasRenderingContext2D, r: Box, t: number) {
  if (reduceMotion) return;
  c.fillStyle = '#FFB52E';
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + t * 0.6;
    const x = r.x + r.w / 2 + Math.cos(a) * r.w * 0.95;
    const y = r.y + r.h * 0.45 + Math.sin(a) * r.h * 0.55;
    const s = 3 + Math.sin(t * 3 + k) * 1.5;
    c.beginPath();
    c.moveTo(x, y - s * 2);
    c.lineTo(x + s * 0.6, y - s * 0.6);
    c.lineTo(x + s * 2, y);
    c.lineTo(x + s * 0.6, y + s * 0.6);
    c.lineTo(x, y + s * 2);
    c.lineTo(x - s * 0.6, y + s * 0.6);
    c.lineTo(x - s * 2, y);
    c.lineTo(x - s * 0.6, y - s * 0.6);
    c.fill();
  }
}

function drawDecorate(t: number, now: number) {
  if (!ctx) return;
  const c = ctx;
  const d = draft();
  drawBackground(c, d.backgroundId, cssW, cssH, t, reduceMotion);
  const r = decorRect();
  const since = (now - st.unmouldAt) / 1000;
  const bounce = reduceMotion || since > 0.8 ? 1 : 1 + Math.sin(since * 12) * 0.12 * (1 - since / 0.8);
  c.save();
  c.translate(r.x + r.w / 2, r.y + r.h / 2);
  c.scale(bounce, bounce);
  c.translate(-(r.x + r.w / 2), -(r.y + r.h / 2));
  drawPop(c, r, d);
  c.restore();
  if (since < 2.5) drawSparkles(c, r, t);
}

// ---------- unlock shop ----------

const SHOP_TABS: [E.Category, string][] = [
  ['flavour', 'Flavours'],
  ['topping', 'Toppings'],
  ['face', 'Faces'],
  ['coating', 'Coatings'],
  ['mould', 'Moulds'],
  ['stick', 'Sticks'],
  ['background', 'Scenes'],
];

function sizeCanvas(c: HTMLCanvasElement): CanvasRenderingContext2D | null {
  const w = c.clientWidth;
  const h = c.clientHeight;
  c.width = w * dpr;
  c.height = h * dpr;
  const x = c.getContext('2d');
  x?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return x;
}

function viewShop() {
  const live = seasons();
  const isEventTab = (t: ShopTab): t is E.EventId => E.EVENTS.some((e) => e.id === t);
  if (isEventTab(st.shopTab) && !live.some((a) => a.def.id === st.shopTab)) st.shopTab = 'flavour';
  const tabs: [ShopTab, string][] = [...live.map((a) => [a.def.id, a.def.name] as [ShopTab, string]), ...SHOP_TABS];
  const tab = st.shopTab;
  const items = isEventTab(tab)
    ? E.SEASONAL_ITEMS.filter((i) => i.event === tab)
    : E.regularItemsIn(tab).filter((i) => !i.free);
  const owned = items.filter((i) => owns(i.id)).length;
  const label = (tabs.find(([id]) => id === tab) as [ShopTab, string])[1];
  const ev = isEventTab(tab) ? live.find((a) => a.def.id === tab) : undefined;
  const card = (i: E.Item) => {
    const own = owns(i.id);
    const can = save.coins >= i.cost;
    const gift = i.giftOnly && !own;
    const price = own
      ? `${ICON.check}Yours`
      : gift
        ? i.event === 'birthday'
          ? 'Gift box'
          : 'In the calendar'
        : `${ICON.coin}${i.cost}`;
    return `<button class="shopcard ${own ? 'owned' : ''}${i.rare ? ' rare' : ''}" data-buy="${i.id}" ${own ? 'aria-disabled="true"' : ''}
        aria-label="${i.name}${i.rare ? ', rare' : ''}, ${own ? 'unlocked' : gift ? 'a gift' : `${i.cost} coins`}">
      ${i.rare ? '<b class="rarebadge">★ Rare</b>' : ''}
      <canvas data-item="${i.id}" aria-hidden="true"></canvas>
      <span class="nm">${i.name}</span>
      <span class="price ${own ? 'own' : gift ? 'gift' : can ? 'can' : 'cant'}">${price}</span>
    </button>`;
  };
  const note = ev
    ? `${ev.def.name} items: ${ev.daysLeft} day${ev.daysLeft === 1 ? '' : 's'} left to get them. Yours to keep forever.`
    : 'Earn coins at the Order Counter: 10 to 40 for each order.';
  return `
    ${header('Unlock Shop', `${owned} of ${items.length} ${label.toLowerCase()} items unlocked`, 'back', coinChip())}
    <div class="scroller cats" role="tablist" aria-label="Categories">${tabs
      .map(
        ([id, l]) =>
          `<button role="tab" class="cat ${isEventTab(id) ? `cat-${id}` : ''}" data-cat="${id}" aria-selected="${tab === id}">${l}</button>`,
      )
      .join('')}</div>
    <div class="shopgrid">${items.map(card).join('')}</div>
    <p class="hint">${note}</p>`;
}

// ---------- gallery ----------

function viewGallery() {
  const n = save.gallery.length;
  const grid = save.gallery
    .map(
      (g) => `<button class="galitem" data-pop="${g.id}" aria-label="${describe(g)}"><canvas data-gal="${g.id}" aria-hidden="true"></canvas></button>`,
    )
    .join('');
  return `
    ${header('Gallery', `${n} of ${E.MAX_GALLERY} pops`, 'back')}
    ${
      n
        ? `<div class="galgrid">${grid}</div>`
        : `<div class="empty card"><p class="big-note">No pops saved yet</p><p>Finish a pop, then tap Save to Gallery to keep it here.</p></div>
           <button class="big primary" id="makeBtn">Make a pop</button>`
    }`;
}

function showPop(id: string) {
  const g = save.gallery.find((p) => p.id === id);
  if (!g) return;
  const when = new Date(g.savedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  modalEl.innerHTML = `<div class="sheet popsheet" role="dialog" aria-modal="true" aria-label="Saved pop">
    <canvas class="bigthumb" aria-hidden="true"></canvas>
    <p class="recipe">${describe(g).replace(' pop:', ' ·').replace(/;/g, ' ·')}</p>
    <p class="when">Saved ${when}</p>
    <div class="row2"><button class="soft" id="mDel">Delete</button><button class="big primary" id="mCopy">Make a copy</button></div>
    <button class="link" id="mClose">Close</button>
  </div>`;
  modalEl.hidden = false;
  const close = () => {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
  };
  (modalEl.querySelector('#mClose') as HTMLElement).onclick = close;
  (modalEl.querySelector('#mDel') as HTMLElement).onclick = () =>
    ask('Delete this pop from your Gallery?', 'Delete', () => {
      save = E.deleteFromGallery(save, id);
      commit();
      S.clunk();
      go('gallery');
    });
  (modalEl.querySelector('#mCopy') as HTMLElement).onclick = () => {
    const copy = () => {
      close();
      st.draft = E.duplicateAsDraft(g, newId());
      st.unmouldAt = 0;
      st.tab = 'toppings';
      commit();
      go('decorate');
      flash('A fresh copy, ready to decorate');
    };
    if (popInProgress()) ask('Make a copy? The pop you are making now will be lost.', 'Make a copy', copy);
    else copy();
  };
  requestAnimationFrame(() => {
    const c = modalEl.querySelector('canvas') as HTMLCanvasElement | null;
    const x = c && sizeCanvas(c);
    if (c && x) drawGalleryThumb(x, g, c.clientWidth, c.clientHeight, true);
  });
}

// ---------- settings ----------

const canVibrate = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

function viewSettings() {
  const rows: [keyof E.Settings, string, string][] = [
    ['music', 'Music', 'A soft tune while you play'],
    ['sound', 'Sound effects', 'Pouring, chimes and crunches'],
    ['haptics', 'Vibration', canVibrate ? 'A little buzz when things happen' : 'Not available on this phone'],
    ['reducedMotion', 'Calm motion', 'Fewer sparkles, bounces and snowflakes'],
    ['expert', 'Expert orders', '4 layers, each within 5'],
  ];
  const styleRow = `<div class="toggle stylerow">
      <span><b>Music style</b><small>${save.settings.musicStyle === 'classic' ? 'The original music box tune' : 'New tunes, with Christmas and Halloween themes'}</small></span>
      <div class="seg two" role="group" aria-label="Music style">
        <button class="segbtn" data-style="tracks" aria-pressed="${save.settings.musicStyle === 'tracks'}">New</button>
        <button class="segbtn" data-style="classic" aria-pressed="${save.settings.musicStyle === 'classic'}">Classic</button>
      </div>
    </div>`;
  return `
    ${header('Settings', 'Sound, motion and progress', 'back')}
    <div class="settings">${rows
      .map(
        ([key, label, note]) => `<div class="toggle">
          <span><b>${label}</b><small>${note}</small></span>
          <button role="switch" data-setting="${key}" aria-checked="${key === 'haptics' && !canVibrate ? false : save.settings[key]}" aria-label="${label}"><i></i></button>
        </div>${key === 'music' ? styleRow : ''}`,
      )
      .join('')}</div>
    <div class="backupbox">
      <span><b>Backup code</b><small>${backupStatus()}</small></span>
      <div class="row2"><button class="soft" id="backupBtn">Make a code</button><button class="soft" id="restoreBtn">Restore</button></div>
    </div>
    <button class="soft danger" id="resetBtn">Reset progress</button>
    <p class="build" id="versionLine">Version 1.5 · Coins: ${save.coins} · Orders served: ${save.completedOrders} · Unlocked: ${
      E.REGULAR_LOCKED.filter((i) => owns(i.id)).length
    } of ${E.REGULAR_LOCKED.length}</p>
    ${
      st.devTaps >= 5 || previewDate
        ? `<div class="previewbox">
        <b>Preview a date</b><small>For grown-ups: see a season before it starts. Anything opened while previewing is kept.</small>
        <div class="seg chips">${[
          ['', 'Off'],
          ['2026-12-03', '3 Dec'],
          ['2026-12-08', '8 Dec'],
          ['2026-12-24', '24 Dec'],
          ['2027-01-05', '5 Jan'],
          ['2027-02-10', '10 Feb'],
          [easterPreview(), 'Easter'],
          ['2027-10-31', '31 Oct'],
        ]
          .map(([v, l]) => `<button class="segbtn" data-preview="${v}" aria-pressed="${(previewDate ?? '') === v}">${l}</button>`)
          .join('')}</div>
      </div>`
        : ''
    }`;
}

// ---------- seasons: banners, advent calendar, birthday gift ----------

const SEASON_ICON: Record<E.EventId, string> = {
  christmas:
    '<svg aria-hidden="true" width="30" height="34" viewBox="0 0 30 34"><path d="M15 1l7 10h-3l6 9h-3l6 9H2l6-9H5l6-9H8z" fill="#7FD49A"/><rect x="13" y="29" width="4" height="4" fill="#C98B55"/><circle cx="15" cy="3" r="2.5" fill="#FFD45C"/><circle cx="11" cy="15" r="1.6" fill="#E0304E"/><circle cx="19" cy="22" r="1.6" fill="#FFD45C"/><circle cx="10" cy="25" r="1.6" fill="#9AD7FF"/></svg>',
  valentine:
    '<svg aria-hidden="true" width="32" height="30" viewBox="0 0 32 30"><path d="M16 28C-4 15 4 0 16 9c12-9 20 6 0 19z" fill="#FFC2D4"/><path d="M16 22C4 14 8 6 16 12c8-6 12 2 0 10z" fill="#FF5C8A"/></svg>',
  easter:
    '<svg aria-hidden="true" width="28" height="34" viewBox="0 0 28 34"><ellipse cx="14" cy="19" rx="12" ry="14" fill="#E0CCFF"/><path d="M3 16q5-4 11 0t11 0v4q-5 4-11 0t-11 0z" fill="#FFF0A8"/><circle cx="9" cy="26" r="2" fill="#FF9CB8"/><circle cx="19" cy="26" r="2" fill="#BFE3FF"/><circle cx="14" cy="9" r="1.8" fill="#C9F0C0"/></svg>',
  halloween:
    '<svg aria-hidden="true" width="34" height="32" viewBox="0 0 34 32"><path d="M17 6q2-5 6-5" stroke="#3FA66B" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="17" cy="19" rx="15" ry="12" fill="#F28A2E"/><path d="M11 15l3 3h-6zM23 15l3 3h-6zM10 23q7 5 14 0l-3 1-2-2-2 2-2-2-2 2z" fill="#33223F"/></svg>',
  birthday:
    '<svg aria-hidden="true" width="32" height="32" viewBox="0 0 32 32"><rect x="4" y="13" width="24" height="17" rx="2" fill="#FF8BD1"/><rect x="2" y="9" width="28" height="6" rx="2" fill="#F0527E"/><rect x="14" y="9" width="4" height="21" fill="#FFE15C"/><path d="M16 9c-3-6-10-5-7-1 1 1 4 1 7 1zm0 0c3-6 10-5 7-1-1 1-4 1-7 1z" fill="#FFE15C"/></svg>',
};

function readyDoors(a: E.ActiveEvent): number[] {
  const t = today();
  return (a.def.calendar ?? []).map((_, i) => i + 1).filter((n) => E.doorState(save, a, n, t) === 'ready');
}

function bannerHTML(a: E.ActiveEvent): string {
  const id = a.def.id;
  let title = '';
  let sub = '';
  title = a.def.banner;
  if (a.def.calendar) {
    const ready = readyDoors(a);
    const word = a.def.doorWord ?? 'door';
    const last = E.doorDate(a, a.def.calendar.length);
    const t = today();
    const beforeLast =
      t.getFullYear() * 10000 + (t.getMonth() + 1) * 100 + t.getDate() < last.y * 10000 + last.m * 100 + last.d;
    sub = ready.length
      ? ready.length === 1
        ? `A ${word} is ready to open`
        : `${ready.length} ${word}s to open`
      : beforeLast
        ? `The next ${word} opens tomorrow`
        : 'Holiday orders pay +10 coins';
  } else {
    const g = E.giftState(save, a, today());
    sub =
      g === 'ready' ? 'Your birthday gift is ready to open' : g === 'locked' ? 'Your gift opens on 8 December' : 'Party orders pay +10 coins';
  }
  const urgent = sub.includes('ready') || sub.includes('to open');
  return `<button class="banner ban-${id} ${urgent ? 'urgent' : ''}" data-event="${id}">
    <span class="bi">${SEASON_ICON[id]}</span>
    <span class="bt"><b>${title}</b><small>${sub}</small></span>
    <span class="bd">${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} left</span>
  </button>`;
}

function drawRewardIcon(c: CanvasRenderingContext2D, r: E.Reward, w: number, h: number) {
  if (r.kind === 'item') {
    drawItemPreview(c, r.id, w, h, reduceMotion);
    return;
  }
  const rad = Math.min(w, h) * 0.32;
  c.fillStyle = '#FFB52E';
  c.strokeStyle = '#8A5A00';
  c.lineWidth = Math.max(2, rad * 0.12);
  c.beginPath();
  c.arc(w / 2, h / 2 - rad * 0.15, rad, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.beginPath();
  c.arc(w / 2, h / 2 - rad * 0.15, rad * 0.55, 0, Math.PI * 2);
  c.stroke();
  c.fillStyle = '#33223F';
  c.font = `800 ${Math.round(rad * 0.75)}px 'Baloo 2', Nunito, sans-serif`;
  c.textAlign = 'center';
  c.fillText(`+${r.amount}`, w / 2, h / 2 + rad * 1.35);
  c.textAlign = 'start';
}

function drawRewardCanvases(root: ParentNode, rewards: E.Reward[]) {
  root.querySelectorAll<HTMLCanvasElement>('canvas[data-rw]').forEach((c) => {
    const r = rewards[Number(c.dataset.rw)];
    const x = sizeCanvas(c);
    if (r && x) drawRewardIcon(x, r, c.clientWidth, c.clientHeight);
  });
}

function showRewards(title: string, got: E.Reward[], after: () => void) {
  modalEl.innerHTML = `<div class="sheet rewards" role="dialog" aria-modal="true" aria-labelledby="rwTitle">
    <p id="rwTitle">${title}</p>
    <div class="rwgrid ${got.length === 1 ? 'one' : ''}">${got
      .map((r, i) => `<div class="rw"><canvas data-rw="${i}" aria-hidden="true"></canvas><span>${E.rewardName(r)}</span></div>`)
      .join('')}</div>
    <button class="big primary" id="mOk">Yay!</button>
  </div>`;
  modalEl.hidden = false;
  (modalEl.querySelector('#mOk') as HTMLElement).onclick = () => {
    modalEl.hidden = true;
    modalEl.innerHTML = '';
    after();
  };
  requestAnimationFrame(() => drawRewardCanvases(modalEl, got));
}

const activeById = (id: E.EventId) => seasons().find((a) => a.def.id === id);

function viewEvent(): string {
  const a = activeById(st.eventId);
  if (!a) {
    return `${header('See you next time', 'This season has finished', 'back')}
      <div class="empty card"><p class="big-note">It’s over for this year</p><p>Everything you collected is yours to keep.</p></div>`;
  }
  if (a.def.calendar) {
    const t = today();
    const cal = a.def.calendar;
    const doors = cal
      .map((r, i) => {
        const n = i + 1;
        const state = E.doorState(save, a, n, t);
        const when = E.doorDate(a, n);
        const label =
          state === 'opened'
            ? `${E.dateText(when)}, opened: ${E.rewardName(r)}`
            : state === 'ready'
              ? `${E.dateText(when)}, ready to open`
              : `Opens on ${E.dateText(when)}`;
        const inner =
          state === 'opened'
            ? `<canvas data-rw="${i}" aria-hidden="true"></canvas><small>${when.d}</small>`
            : `<span class="dn">${when.d}</span>${state === 'locked' ? `<i>${ICON.lock}</i>` : ''}`;
        return `<button class="door ${state}" data-door="${n}" aria-label="${label}">${inner}</button>`;
      })
      .join('');
    return `
      ${header(a.def.calendarTitle ?? 'Calendar', `${a.def.name} · ${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} left`, 'back', coinChip())}
      <div class="advent ev-${a.def.id}">${doors}</div>
      <button class="big primary" id="evShop">${a.def.name} shop</button>
      <p class="hint">${a.def.calendarHint ?? ''}</p>`;
  }
  const g = E.giftState(save, a, today());
  const rewards = a.def.gift?.rewards ?? [];
  return `
    ${header('Birthday week', `${a.daysLeft} day${a.daysLeft === 1 ? '' : 's'} left`, 'back', coinChip())}
    <div class="stage card giftstage"><canvas id="cv" role="img" aria-label="${g === 'opened' ? 'An opened birthday gift' : 'A wrapped birthday gift'}"></canvas></div>
    <p class="recipe">${g === 'opened' ? 'Happy birthday! Your gift is opened.' : g === 'ready' ? 'Happy birthday! Your gift is ready.' : 'Your gift opens on 8 December'}</p>
    <div class="giftlist">${rewards
      .map((r, i) => `<div class="rw"><canvas data-rw="${i}" aria-hidden="true"></canvas><span>${E.rewardName(r)}</span></div>`)
      .join('')}</div>
    <button class="big primary" id="giftBtn" ${g === 'ready' ? '' : 'aria-disabled="true"'}>${g === 'opened' ? 'Opened' : 'Open your gift'}</button>`;
}

function drawGift(t: number) {
  if (!ctx) return;
  const c = ctx;
  const a = activeById('birthday');
  const opened = a ? E.giftState(save, a, today()) === 'opened' : false;
  drawBackground(c, 'party', cssW, cssH, t, reduceMotion);
  const bw = Math.min(cssW * 0.5, cssH * 0.55);
  const x = (cssW - bw) / 2;
  const y = cssH * 0.88 - bw * 0.8;
  const wob = opened || reduceMotion ? 0 : Math.sin(t * 6) * 0.04 * (Math.sin(t * 1.3) > 0.6 ? 1 : 0);
  c.save();
  c.translate(cssW / 2, y + bw * 0.8);
  c.rotate(wob);
  c.translate(-cssW / 2, -(y + bw * 0.8));
  c.fillStyle = '#FF8BD1';
  c.fillRect(x, y + bw * 0.2, bw, bw * 0.6);
  c.fillStyle = '#FFE15C';
  c.fillRect(x + bw * 0.44, y + bw * 0.2, bw * 0.12, bw * 0.6);
  c.save();
  if (opened) {
    c.translate(x + bw, y + bw * 0.2);
    c.rotate(0.5);
    c.translate(-(x + bw), -(y + bw * 0.2));
    c.translate(bw * 0.1, -bw * 0.25);
  }
  c.fillStyle = '#F0527E';
  c.fillRect(x - bw * 0.05, y + bw * 0.06, bw * 1.1, bw * 0.17);
  c.fillStyle = '#FFE15C';
  c.fillRect(x + bw * 0.44, y + bw * 0.06, bw * 0.12, bw * 0.17);
  c.beginPath();
  c.ellipse(x + bw * 0.38, y + bw * 0.02, bw * 0.12, bw * 0.06, -0.4, 0, Math.PI * 2);
  c.ellipse(x + bw * 0.62, y + bw * 0.02, bw * 0.12, bw * 0.06, 0.4, 0, Math.PI * 2);
  c.fill();
  c.restore();
  c.restore();
  if (opened && !reduceMotion) {
    const cols = ['#F0527E', '#FFC93C', '#4F63D8', '#8BD14E', '#9B59D0'];
    for (let k = 0; k < 24; k++) {
      const p = (t * 0.25 + k / 24) % 1;
      c.fillStyle = cols[k % cols.length];
      c.globalAlpha = 1 - p;
      c.fillRect(cssW / 2 + Math.sin(k * 2.3) * bw * 0.7 * p, y + bw * 0.2 - p * cssH * 0.5, 6, 6);
    }
    c.globalAlpha = 1;
  }
}

// ---------- backup codes ----------

const DAY_MS = 86400000;
const BACKUP_NUDGE_DAYS = 14;

const hasProgress = () =>
  save.coins > 0 || save.completedOrders > 0 || save.gallery.length > 0 || save.unlocked.length > E.FREE_ITEM_IDS.length;

/** Time for a fresh backup: some progress, and no code in the last two weeks. */
function needsBackup(): boolean {
  if (!hasProgress()) return false;
  return save.lastBackupAt === null || Date.now() - save.lastBackupAt > BACKUP_NUDGE_DAYS * DAY_MS;
}

function backupStatus(): string {
  if (save.lastBackupAt === null) return 'No backup yet. Make a code and keep it in Notes.';
  const days = Math.floor((Date.now() - save.lastBackupAt) / DAY_MS);
  const when = days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
  return `Last code made ${when}. Make a new one after big progress.`;
}

const dateOf = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });

function closeModal() {
  modalEl.hidden = true;
  modalEl.innerHTML = '';
}

async function makeBackup() {
  const now = Date.now();
  let code = '';
  try {
    code = await E.packBackup(save, now);
  } catch {
    flash('Sorry, the code couldn’t be made. Try again.');
    return;
  }
  save = { ...save, lastBackupAt: now };
  commit();
  const canShare = typeof navigator.share === 'function' && window.top === window.self;
  modalEl.innerHTML = `<div class="sheet backup" role="dialog" aria-modal="true" aria-labelledby="bkTitle">
    <p id="bkTitle">Your backup code</p>
    <small>It holds everything right now: ${E.describeBackup(save)}, unlocks and holiday progress. Keep it in Notes. Make a new one after big progress.</small>
    <textarea id="bkCode" readonly rows="5" aria-label="Backup code"></textarea>
    <div class="${canShare ? 'row2' : 'row1'}">
      <button class="big primary" id="mCopy">Copy</button>
      ${canShare ? '<button class="soft tall" id="mShare">Share…</button>' : ''}
    </div>
    <button class="link" id="mClose">Done</button>
  </div>`;
  modalEl.hidden = false;
  const box = modalEl.querySelector('#bkCode') as HTMLTextAreaElement;
  box.value = code;
  (modalEl.querySelector('#mClose') as HTMLElement).onclick = () => {
    closeModal();
    go('settings');
  };
  (modalEl.querySelector('#mCopy') as HTMLElement).onclick = async () => {
    try {
      await navigator.clipboard.writeText(code);
      flash('Copied! Paste it into Notes.');
      S.chime();
    } catch {
      box.focus();
      box.select();
      flash('Tap and hold the code, then Copy');
    }
  };
  const share = modalEl.querySelector('#mShare') as HTMLElement | null;
  if (share)
    share.onclick = () => {
      navigator.share({ title: 'Frosty Pop backup code', text: code }).catch(() => {
        /* closed */
      });
    };
}

function showRestore() {
  modalEl.innerHTML = `<div class="sheet backup" role="dialog" aria-modal="true" aria-labelledby="rsTitle">
    <p id="rsTitle">Restore from a code</p>
    <small>Paste a backup code. It replaces the progress on this phone.</small>
    <textarea id="rsCode" rows="5" placeholder="FROSTYPOP.1…" aria-label="Paste the backup code here" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
    <p class="err" id="rsErr" role="alert"></p>
    <div class="row2"><button class="soft" id="mNo">Cancel</button><button class="big primary" id="mGo">Restore</button></div>
  </div>`;
  modalEl.hidden = false;
  const box = modalEl.querySelector('#rsCode') as HTMLTextAreaElement;
  const err = modalEl.querySelector('#rsErr') as HTMLElement;
  (modalEl.querySelector('#mNo') as HTMLElement).onclick = closeModal;
  (modalEl.querySelector('#mGo') as HTMLElement).onclick = async () => {
    const r = await E.unpackBackup(box.value);
    if (!r.ok) {
      err.textContent = r.reason;
      S.nope();
      return;
    }
    const when = r.madeAt ? ` from ${dateOf(r.madeAt)}` : '';
    ask(`Restore the backup${when}? ${E.describeBackup(r.save)}. It replaces what’s on this phone now.`, 'Restore', () => {
      save = { ...r.save, lastBackupAt: r.madeAt || Date.now() };
      st.draft = save.activeDraft;
      st.order = save.activeOrder;
      commit();
      applySettings();
      go('home');
      S.chime();
      flash('Backup restored!');
    });
  };
  box.focus();
}

// ---------- order counter ----------

/** Special visitors say hello their own way. */
function greeting(customer: string): string {
  const sp = E.EVENTS.find((e) => e.special?.customer === customer)?.special;
  return sp ? `${sp.greeting} ` : '';
}

function newOrder(): E.Order {
  return E.generateOrder(Math.random, save, newId(), seasons(), today());
}

function ensureOrder(): E.Order {
  // a season starting (or ending) swaps a waiting order for one that fits
  const wantEvent = seasons()[0]?.def.id;
  if (st.order && !orderInProgress(st.order) && st.order.event !== wantEvent) st.order = null;
  if (!st.order) {
    st.order = newOrder();
    commit();
  }
  return st.order;
}

/** True when a pop for this order is being made and not yet served. */
const orderInProgress = (o: E.Order) =>
  !!st.draft && st.draft.mode === 'order' && st.draft.orderId === o.id && st.draft.stage !== 'result';

/** True when a pop is being made and not yet finished, whatever it is for. */
const popInProgress = () =>
  !!st.draft && st.draft.stage !== 'result' && (st.draft.stage !== 'mould' || st.draft.layers.length > 0);

function viewCounter() {
  const o = ensureOrder();
  const n = save.completedOrders;
  return `
    ${header('Order Counter', `${n} order${n === 1 ? '' : 's'} served`, 'back', coinChip())}
    <div class="stage card shop"><canvas id="cv" role="img" aria-label="${o.customerId} is waiting at the counter"></canvas>
      <p class="bubble"><b>${o.customerId}:</b> ${greeting(o.customerId)}Can I have a ${o.name}, please?</p></div>
    ${orderCardHTML(o)}
    <div class="toggle">
      <span><b>Expert orders</b><small>4 layers, each within 5</small></span>
      <button role="switch" id="expertBtn" aria-checked="${save.settings.expert}" aria-label="Expert orders"><i></i></button>
    </div>
    <button class="big primary" id="startBtn">${orderInProgress(o) ? 'Continue order' : 'Start order'}</button>
    <button class="link" id="skipBtn">Serve someone else</button>`;
}

function startOrder() {
  const o = ensureOrder();
  if (orderInProgress(o) && st.draft) return go(screenForDraft(st.draft));
  const begin = () => {
    st.draft = E.createDraft({ id: newId(), mode: 'order', orderId: o.id, attemptId: newId() });
    st.wiped = false;
    commit();
    go('mould');
  };
  if (popInProgress()) ask('Start this order? The pop you are making will be lost.', 'Start order', begin);
  else begin();
}

// ---------- result and eating ----------

let biteLayer: HTMLCanvasElement | null = null;

function wantedText(o: E.Order, key: E.CriterionKey): string {
  const names = (ids: string[]) => ids.map((id) => E.item(id).name).join(', ');
  switch (key) {
    case 'mould':
      return `Wanted the ${E.item(o.mouldId).name.toLowerCase()} mould`;
    case 'flavours':
      return `Wanted ${o.layers.map((l) => E.item(l.flavourId).name).join(', then ')}`;
    case 'proportions':
      return `Wanted ${o.layers.map((l) => l.units).join(' / ')}, each within ${o.expert ? 5 : 10}`;
    case 'coating':
      return `Wanted ${coatingText(o).toLowerCase()}`;
    case 'toppings':
      return o.toppingIds.length ? `Wanted ${names(o.toppingIds)}` : 'Wanted no toppings';
  }
}

function viewOrderResult(d: E.Draft, o: E.Order) {
  const ev = E.evaluate(d, o);
  const titles = ['Let’s try again', 'Almost!', 'Nice work!', `${o.customerId} loves it!`];
  const rows = ev.criteria
    .map(
      (c) => `<li class="${c.met ? 'yes' : 'no'}">
        <span class="mk">${c.met ? ICON.check : ICON.cross}</span>
        <span class="lb">${c.label}${c.met ? '' : `<small>${wantedText(o, c.key)}</small>`}</span>
        <span class="pt">${c.points}/${c.max}</span></li>`,
    )
    .join('');
  return `
    ${header(titles[ev.stars], `Order: ${o.name}`, 'home', coinChip())}
    <div class="stage card scene small"><canvas id="cv" role="img" aria-label="${describe(d)}"></canvas></div>
    <div class="scorecard">
      <div class="stars" role="img" aria-label="${ev.stars} of 3 stars">${[1, 2, 3].map((n) => ICON.star(ev.stars >= n)).join('')}</div>
      <p class="total">${ev.score} points <span class="earned">${ICON.coin}+${ev.coins + (o.bonus ?? 0)}</span></p>
      <ul class="crit">${rows}</ul>
    </div>
    <button class="link" id="saveBtn">Save to Gallery</button>
    <div class="${ev.score < 100 ? 'row2' : 'row1'}">
      ${ev.score < 100 ? '<button class="soft tall" id="retryBtn">Retry</button>' : ''}
      <button class="big primary" id="nextBtn">Next order</button>
    </div>
    <p class="hint" id="hint" aria-live="polite"></p>`;
}

function retryOrder() {
  const o = st.order;
  if (!o) return;
  st.draft = E.createDraft({ id: newId(), mode: 'order', orderId: o.id, attemptId: newId() });
  st.wiped = false;
  commit();
  go('mould');
}

function nextOrder() {
  st.order = newOrder();
  st.draft = null;
  commit();
  go('counter');
}

function viewResult() {
  const d = draft();
  const o = currentOrder();
  if (o) return viewOrderResult(d, o);
  return `
    ${header(E.isEaten(d) ? 'All gone!' : 'Your pop!', 'Step 5 of 5 · Creative Studio', 'home')}
    <div class="stage card scene"><canvas id="cv" role="img" aria-label="${describe(d)}"></canvas></div>
    <p class="recipe" id="recipe"></p>
    <div class="row2">
      <button class="soft" id="moreBtn">Keep decorating</button>
      <button class="soft" id="saveBtn">Save to Gallery</button>
    </div>
    <div class="row2">
      <button class="big primary" id="eatBtn">Take a bite</button>
      <button class="big dark" id="newPopBtn">New pop</button>
    </div>
    <p class="hint" id="hint" aria-live="polite"></p>`;
}

function resultRect(): Box {
  if (currentOrder()) return popRect(draft().mouldId, { x: 0, y: cssH * 0.06, w: cssW * 0.62, h: cssH * 0.88 }, 0.6);
  return popRect(draft().mouldId, { x: 0, y: cssH * 0.06, w: cssW, h: cssH * 0.86 }, 0.55);
}

function takeBite() {
  const res = E.bite(draft());
  if (!res.ok) {
    flash(res.reason);
    return;
  }
  st.draft = res.draft;
  S.crunch();
  haptic(12);
  if (!reduceMotion) {
    const r = resultRect();
    const cutY = r.y + r.h * (res.draft.bites / E.BITES_TO_FINISH) * 0.85;
    const cols = res.draft.layers.map((l) => E.item(l.flavourId).colour);
    if (res.draft.coatingId) cols.push(E.item(res.draft.coatingId).colour);
    for (let k = 0; k < 14; k++) {
      st.crumbs.push({
        x: r.x + Math.random() * r.w,
        y: cutY,
        vx: (Math.random() - 0.5) * 140,
        vy: -60 - Math.random() * 120,
        c: cols[k % cols.length],
        life: 1,
      });
    }
  }
  if (E.isEaten(res.draft)) {
    st.hintUntil = 0;
    setTimeout(() => S.chime(), 250);
    if (!currentOrder()) ($('h1') as HTMLElement).textContent = 'All gone!';
  }
  commit();
  refresh();
}

function refreshResult() {
  const d = draft();
  const saved = save.gallery.some((g) => g.sourceId === d.id);
  const sb = $('#saveBtn');
  if (sb) {
    sb.textContent = saved ? 'Saved in your Gallery' : 'Save to Gallery';
    sb.setAttribute('aria-disabled', String(saved));
  }
  if (currentOrder()) {
    const left = E.BITES_TO_FINISH - d.bites;
    const now = performance.now();
    ($('#hint') as HTMLElement).textContent =
      now < st.hintUntil ? st.hint : E.isEaten(d) ? 'Yum! All gone' : d.bites ? `${left} bite${left === 1 ? '' : 's'} left` : 'Tap your pop to eat it';
    return;
  }
  const eaten = E.isEaten(d);
  ($('#recipe') as HTMLElement).textContent = describe(d).replace(' pop:', ' ·').replace(/;/g, ' ·');
  ($('#moreBtn') as HTMLElement).setAttribute('aria-disabled', String(d.bites > 0));
  ($('#eatBtn') as HTMLElement).setAttribute('aria-disabled', String(eaten));
  ($('#eatBtn') as HTMLElement).textContent = eaten ? 'All gone' : d.bites ? 'Another bite' : 'Take a bite';
  const hint = eaten
    ? 'Yum! Tap New pop to make another'
    : d.bites
      ? `${E.BITES_TO_FINISH - d.bites} bite${E.BITES_TO_FINISH - d.bites === 1 ? '' : 's'} left`
      : 'Tap the pop to take a bite';
  const now = performance.now();
  ($('#hint') as HTMLElement).textContent = now < st.hintUntil ? st.hint : hint;
  cv?.setAttribute('aria-label', eaten ? 'Only the stick is left' : describe(d));
}

function drawResult(t: number, dt: number) {
  if (!ctx || !cv) return;
  const c = ctx;
  const d = draft();
  drawBackground(c, d.backgroundId, cssW, cssH, t, reduceMotion);
  const o = currentOrder();
  if (o) {
    const ev = E.evaluate(d, o);
    drawCustomer(c, { x: cssW * 0.56, y: cssH * 0.28, w: cssW * 0.4, h: cssH * 0.72 }, o.customerId, moodFor(ev.stars), t, reduceMotion, hatToday());
  }
  const r = resultRect();
  drawPopStick(c, r, d);
  if (!E.isEaten(d)) {
    if (!biteLayer) biteLayer = document.createElement('canvas');
    if (biteLayer.width !== cv.width || biteLayer.height !== cv.height) {
      biteLayer.width = cv.width;
      biteLayer.height = cv.height;
    }
    const lc = biteLayer.getContext('2d');
    if (lc) {
      lc.setTransform(1, 0, 0, 1, 0, 0);
      lc.clearRect(0, 0, biteLayer.width, biteLayer.height);
      lc.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawPop(lc, r, d, { stick: false });
      if (d.bites > 0) {
        const cutY = r.y + r.h * (d.bites / E.BITES_TO_FINISH) * 0.85;
        const rr = r.w * 0.16;
        lc.globalCompositeOperation = 'destination-out';
        lc.beginPath();
        lc.rect(r.x - r.w, r.y - r.h, r.w * 3, cutY - (r.y - r.h));
        let k = 0;
        for (let x = r.x - rr; x <= r.x + r.w + rr; x += rr * 1.45, k++) {
          const jy = (((k * 37 + d.bites * 11) % 7) / 7 - 0.5) * rr * 0.6;
          lc.moveTo(x + rr, cutY + jy);
          lc.arc(x, cutY + jy, rr, 0, Math.PI * 2);
        }
        lc.fill();
        lc.globalCompositeOperation = 'source-over';
      }
      c.drawImage(biteLayer, 0, 0, cssW, cssH);
    }
  }
  // crumbs
  for (const p of st.crumbs) {
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 0.9;
    c.globalAlpha = Math.max(0, p.life);
    c.fillStyle = p.c;
    c.fillRect(p.x - 2.5, p.y - 2.5, 5, 5);
  }
  c.globalAlpha = 1;
  st.crumbs = st.crumbs.filter((p) => p.life > 0 && p.y < cssH + 10);
}

// ---------- events ----------

function softTap(el: HTMLElement, fn: () => void) {
  el.addEventListener('click', () => {
    S.unlockAudio();
    fn();
  });
}

const bind: Record<Screen, () => void> = {
  home() {
    const pb = $('#playBtn');
    if (pb) softTap(pb, () => st.draft && go(screenForDraft(st.draft)));
    softTap($('#creativeBtn') as HTMLElement, () => {
      if (popInProgress()) ask('Start a new pop? The one you are making will be lost.', 'Start new', startNewPop);
      else startNewPop();
    });
    softTap($('#counterBtn') as HTMLElement, () => go('counter'));
    softTap($('#settingsBtn') as HTMLElement, () => go('settings'));
    app.querySelectorAll<HTMLElement>('[data-event]').forEach((b) =>
      softTap(b, () => {
        st.eventId = b.dataset.event as E.EventId;
        go('event');
      }),
    );
    softTap($('#galleryBtn') as HTMLElement, () => go('gallery'));
    softTap($('#shopBtn') as HTMLElement, () => go('shop'));
  },

  shop() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('home'));
    app.querySelectorAll<HTMLElement>('[data-cat]').forEach((b) =>
      softTap(b, () => {
        st.shopTab = b.dataset.cat as ShopTab;
        S.tick();
        go('shop');
      }),
    );
    app.querySelectorAll<HTMLElement>('[data-buy]').forEach((b) =>
      softTap(b, () => {
        const id = b.dataset.buy as string;
        if (owns(id)) return flash(`You already have ${E.item(id).name}`);
        offerUnlock(id, () => go('shop'));
      }),
    );
    requestAnimationFrame(() => {
      app.querySelectorAll<HTMLCanvasElement>('canvas[data-item]').forEach((c) => {
        const x = sizeCanvas(c);
        if (x) drawItemPreview(x, c.dataset.item as string, c.clientWidth, c.clientHeight, reduceMotion);
      });
      ($('.cat[aria-selected="true"]') as HTMLElement | null)?.scrollIntoView({ inline: 'center', block: 'nearest' });
    });
  },

  gallery() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('home'));
    const mk = $('#makeBtn');
    if (mk) softTap(mk, () => (popInProgress() ? go(screenForDraft(draft())) : startNewPop()));
    app.querySelectorAll<HTMLElement>('[data-pop]').forEach((b) => softTap(b, () => showPop(b.dataset.pop as string)));
    requestAnimationFrame(() => {
      app.querySelectorAll<HTMLCanvasElement>('canvas[data-gal]').forEach((c) => {
        const g = save.gallery.find((p) => p.id === c.dataset.gal);
        const x = sizeCanvas(c);
        if (g && x) drawGalleryThumb(x, g, c.clientWidth, c.clientHeight, true);
      });
    });
  },

  event() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('home'));
    const a = activeById(st.eventId);
    if (!a) return;
    const cal = a.def.calendar ?? [];
    app.querySelectorAll<HTMLElement>('[data-door]').forEach((b) =>
      softTap(b, () => {
        const n = Number(b.dataset.door);
        const state = E.doorState(save, a, n, today());
        if (state === 'opened') return flash(`${E.dateText(E.doorDate(a, n))}: ${E.rewardName(cal[n - 1])}`);
        const r = E.openDoor(save, a, n, today());
        if (!r.ok) {
          flash(r.reason);
          S.nope();
          return;
        }
        save = r.save;
        commit();
        S.chime();
        haptic(20);
        showRewards(E.dateText(E.doorDate(a, n)), r.got, () => go('event'));
      }),
    );
    const shop = $('#evShop');
    if (shop)
      softTap(shop, () => {
        st.shopTab = a.def.id;
        go('shop');
      });
    const gift = $('#giftBtn');
    if (gift)
      softTap(gift, () => {
        const r = E.openGift(save, a, today());
        if (!r.ok) {
          flash(r.reason);
          S.nope();
          return;
        }
        save = r.save;
        commit();
        S.chime();
        haptic(30);
        showRewards('Happy birthday!', r.got, () => go('event'));
      });
    requestAnimationFrame(() => drawRewardCanvases(app, a.def.calendar ?? a.def.gift?.rewards ?? []));
  },

  settings() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('home'));
    softTap($('#versionLine') as HTMLElement, () => {
      st.devTaps++;
      if (st.devTaps === 5) go('settings');
    });
    app.querySelectorAll<HTMLElement>('[data-preview]').forEach((b) =>
      softTap(b, () => {
        const v = b.dataset.preview || null;
        previewDate = v;
        try {
          if (v) localStorage.setItem(PREVIEW_KEY, v);
          else localStorage.removeItem(PREVIEW_KEY);
        } catch {
          /* ignore */
        }
        if (st.order && !orderInProgress(st.order)) st.order = null;
        commit();
        S.setMusicTrack(seasonTrack());
        go('settings');
        flash(v ? `Previewing ${b.textContent}` : 'Back to today');
      }),
    );
    app.querySelectorAll<HTMLElement>('[data-setting]').forEach((b) =>
      softTap(b, () => {
        const key = b.dataset.setting as keyof E.Settings;
        if (key === 'haptics' && !canVibrate) return flash('This phone can’t vibrate for games');
        save = { ...save, settings: { ...save.settings, [key]: !save.settings[key] } };
        if (key === 'expert' && st.order && !orderInProgress(st.order)) st.order = null;
        applySettings();
        commit();
        if (key === 'music' && save.settings.music) S.startMusicIfOn();
        S.tick();
        go('settings');
      }),
    );
    app.querySelectorAll<HTMLElement>('[data-style]').forEach((b) =>
      softTap(b, () => {
        const musicStyle = b.dataset.style as E.MusicStyle;
        if (musicStyle === save.settings.musicStyle) return;
        save = { ...save, settings: { ...save.settings, musicStyle, music: true } };
        applySettings();
        commit();
        S.startMusicIfOn();
        go('settings');
        flash(musicStyle === 'classic' ? 'Classic music box on' : 'New music on');
      }),
    );
    softTap($('#backupBtn') as HTMLElement, () => void makeBackup());
    softTap($('#restoreBtn') as HTMLElement, showRestore);
    softTap($('#resetBtn') as HTMLElement, () =>
      ask(
        'Reset everything? Coins, unlocks, orders and your Gallery will be deleted. This can’t be undone.',
        'Reset',
        () => {
          save = E.resetProgress(save);
          st.draft = null;
          st.order = null;
          commit();
          go('home');
          flash('Everything is reset. Have fun!');
        },
      ),
    );
  },

  counter() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('home'));
    softTap($('#startBtn') as HTMLElement, startOrder);
    softTap($('#expertBtn') as HTMLElement, () => {
      const expert = !save.settings.expert;
      save = { ...save, settings: { ...save.settings, expert } };
      const o = ensureOrder();
      if (!orderInProgress(o)) {
        st.order = newOrder();
        commit();
        go('counter');
        flash(expert ? 'Expert orders are on' : 'Expert orders are off');
      } else {
        commit();
        go('counter');
        flash(expert ? 'Expert orders start with the next customer' : 'Normal orders start with the next customer');
      }
      S.tick();
    });
    softTap($('#skipBtn') as HTMLElement, () => {
      const o = ensureOrder();
      if (orderInProgress(o)) ask('Serve someone else? Your pop for this order will be lost.', 'Next customer', nextOrder);
      else {
        S.tick();
        nextOrder();
      }
    });
    requestAnimationFrame(() => drawPreviews(app, ensureOrder()));
  },

  mould() {
    softTap($('[data-act="back"]') as HTMLElement, () => go(currentOrder() ? 'counter' : 'home'));
    app.querySelectorAll<HTMLElement>('[data-mould]').forEach((b) =>
      softTap(b, () => {
        const id = b.dataset.mould as string;
        if (!owns(id)) return offerUnlock(id, () => go('mould'));
        const r = E.chooseMould(draft(), id);
        if (!r.ok && r.code === 'confirm') {
          ask(r.reason, 'Empty it', () => {
            apply(E.chooseMould(draft(), id, true), S.tick);
            go('mould');
          });
          return;
        }
        if (apply(r, S.tick)) go('mould');
      }),
    );
    app.querySelectorAll<HTMLElement>('[data-stick]').forEach((b) =>
      softTap(b, () => {
        const id = b.dataset.stick as string;
        if (!owns(id)) return offerUnlock(id, () => go('mould'));
        if (apply(E.chooseStick(draft(), id), S.tick)) go('mould');
      }),
    );
    softTap($('#goPour') as HTMLElement, () => {
      if (apply(E.startPouring(draft()))) go('pour');
    });
    requestAnimationFrame(drawThumbs);
  },

  pour() {
    softTap($('[data-act="back"]') as HTMLElement, () => go('mould'));
    if (!owns(st.flavour)) st.flavour = 'cherry';
    app.querySelectorAll<HTMLElement>('[data-flavour]').forEach((b) =>
      softTap(b, () => {
        if (!owns(b.dataset.flavour as string)) return offerUnlock(b.dataset.flavour as string, () => go('pour'));
        st.flavour = b.dataset.flavour as string;
        S.tick();
        refresh();
      }),
    );

    const pourBtn = $('#pourBtn') as HTMLElement;
    pourBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      S.unlockAudio();
      if (startPour()) pourBtn.setPointerCapture(e.pointerId);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      pourBtn.addEventListener(ev, () => stopPour());
    }
    pourBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    pourBtn.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        S.unlockAudio();
        startPour();
      }
    });
    pourBtn.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') stopPour();
    });

    softTap($('#tapBtn') as HTMLElement, () => apply(E.pour(draft(), st.flavour, E.TAP_POUR), S.blip));

    const tool = (name: string) => $(`[data-tool="${name}"]`) as HTMLElement;
    softTap(tool('undo'), () => apply(E.undoPour(draft()), S.blip));
    softTap(tool('reset'), () => {
      if (!draft().layers.length) return flash('Nothing to reset');
      ask('Empty the mould and start pouring again?', 'Empty it', () => apply(E.resetPour(draft()), S.clunk));
    });
    softTap(tool('stick'), () => {
      if (apply(E.insertStick(draft()), S.pop)) {
        st.stickAnimStart = performance.now();
        haptic(15);
        flash('Stick in! Time to freeze');
      }
    });
    softTap(tool('freeze'), () => {
      if (apply(E.startFreeze(draft()), S.clunk)) {
        st.freezeStart = performance.now();
        st.wiped = false;
        snow.length = 0;
        go('freezer');
      }
    });
  },

  freezer() {
    const d = draft();
    if (d.stage === 'freezing' && !st.freezeStart) st.freezeStart = performance.now();
    const stage = $('.stage') as HTMLElement;
    const wipe = (e: PointerEvent) => {
      if (draft().stage !== 'frozen' || st.wiped) return;
      if (e.type === 'pointermove' && e.buttons === 0 && e.pointerType === 'mouse') return;
      wipeAt(e.clientX, e.clientY);
    };
    stage.addEventListener('pointerdown', (e) => {
      S.unlockAudio();
      stage.setPointerCapture(e.pointerId);
      wipe(e);
    });
    stage.addEventListener('pointermove', wipe);
    softTap($('#wipeAll') as HTMLElement, () => {
      if (draft().stage === 'freezing') return flash('Still freezing…');
      revealPop();
      refresh();
    });
    softTap($('#unmouldBtn') as HTMLElement, () => {
      if (draft().stage === 'freezing') return flash('Still freezing…');
      if (!st.wiped) return flash('Wipe the frost first, or tap Wipe for me');
      if (apply(E.unmould(draft()), S.pop)) {
        st.unmouldAt = performance.now();
        haptic(20);
        st.tab = 'toppings';
        go('decorate');
      }
    });
  },

  decorate() {
    softTap($('[data-act="home"]') as HTMLElement, () => go('home'));
    app.querySelectorAll<HTMLElement>('[data-tab]').forEach((b) =>
      softTap(b, () => {
        st.tab = b.dataset.tab as Tab;
        S.tick();
        renderTray();
        refresh();
      }),
    );
    renderTray();

    // tap to place; pinch with two fingers to resize the last sticker
    const stage = $('.stage') as HTMLElement;
    const pts = new Map<number, { x: number; y: number; sx: number; sy: number }>();
    let pinchBase = 0;
    let pinchApplied = 1;
    let pinched = false;
    const spread = () => {
      const [a, b] = [...pts.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    stage.addEventListener('pointerdown', (e) => {
      S.unlockAudio();
      stage.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      if (pts.size === 2) {
        pinchBase = spread();
        pinchApplied = 1;
        pinched = true;
      }
    });
    stage.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pts.size === 2 && pinchBase > 0) {
        const ratio = spread() / pinchBase;
        const f = ratio / pinchApplied;
        if (Math.abs(f - 1) > 0.05) {
          const r = E.resizeLastTopping(draft(), f);
          if (r.ok) st.draft = r.draft;
          pinchApplied = ratio;
        }
      }
    });
    const up = (e: PointerEvent) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      pts.delete(e.pointerId);
      if (!pinched && e.type === 'pointerup' && Math.hypot(p.x - p.sx, p.y - p.sy) < 14) {
        placeAt(e.clientX, e.clientY);
      }
      if (pts.size === 0) {
        if (pinched) commit();
        pinched = false;
      }
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);

    softTap($('[data-tool="undo"]') as HTMLElement, () => apply(E.undoTopping(draft()), S.blip));
    softTap($('[data-tool="clear"]') as HTMLElement, () =>
      ask('Take all the toppings off?', 'Clear', () => apply(E.clearToppings(draft()), S.clunk)),
    );
    softTap($('#finishBtn') as HTMLElement, () => {
      const o = currentOrder();
      const r = E.finish(draft());
      if (!r.ok) {
        flash(r.reason);
        return;
      }
      st.draft = r.draft;
      if (o) {
        // coins and the attempt record are saved together in one write
        save = E.serve(save, r.draft, o).save;
      }
      S.chime();
      st.crumbs = [];
      commit();
      go('result');
    });
  },

  result() {
    softTap($('[data-act="home"]') as HTMLElement, () => go('home'));
    softTap($('#saveBtn') as HTMLElement, () => {
      const r = E.saveToGallery(save, draft(), newId(), Date.now());
      if (!r.ok) {
        flash(r.reason);
        S.nope();
        return;
      }
      save = r.save;
      commit();
      S.chime();
      flash('Saved to your Gallery');
      refresh();
    });
    const stageEl = $('.stage') as HTMLElement;
    if (currentOrder()) {
      const rb = $('#retryBtn');
      if (rb) softTap(rb, retryOrder);
      softTap($('#nextBtn') as HTMLElement, nextOrder);
      stageEl.addEventListener('click', () => {
        S.unlockAudio();
        takeBite();
      });
      return;
    }
    softTap($('#moreBtn') as HTMLElement, () => {
      if (apply(E.reopen(draft()), S.tick)) go('decorate');
    });
    softTap($('#eatBtn') as HTMLElement, takeBite);
    softTap($('#newPopBtn') as HTMLElement, () => {
      const d = draft();
      if (E.isEaten(d) || save.gallery.some((g) => g.sourceId === d.id)) return startNewPop();
      ask('Start a new pop? This one isn’t saved in your Gallery.', 'New pop', startNewPop);
    });
    const stage = $('.stage') as HTMLElement;
    stage.addEventListener('click', (e) => {
      if (!cv) return;
      const rect = cv.getBoundingClientRect();
      const r = resultRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h * 1.1) {
        S.unlockAudio();
        takeBite();
      }
    });
  },
};

// tapping a greyed-out control explains why
app.addEventListener(
  'click',
  (e) => {
    const el = (e.target as HTMLElement).closest('[aria-disabled="true"]') as HTMLElement | null;
    if (!el) return;
    // the Pour button explains itself on pointerdown; its release click is ignored
    if (el.id === 'pourBtn') {
      e.stopImmediatePropagation();
      return;
    }
    if (el.dataset.soon) {
      e.stopImmediatePropagation();
      S.unlockAudio();
      flash(`${el.dataset.soon} is coming in a later update`);
      return;
    }
    if (st.screen === 'result' && st.draft) {
      e.stopImmediatePropagation();
      flash(
        el.id === 'saveBtn' ? 'Already in your Gallery' : el.id === 'moreBtn' ? "You've started eating it!" : 'All gone! Tap New pop',
      );
      S.nope();
      return;
    }
    if (st.screen === 'decorate') {
      if (!el.dataset.tool) return; // locked chips explain their price themselves
      e.stopImmediatePropagation();
      flash('Nothing to undo yet');
      S.nope();
      return;
    }
    if (st.screen !== 'pour' || el.dataset.flavour) return;
    e.stopImmediatePropagation();
    if (st.draft) {
      const d = st.draft;
      const tool = el.dataset.tool;
      const reason =
        tool === 'stick'
          ? E.canInsertStick(d)
          : tool === 'freeze'
            ? E.canFreeze(d)
            : tool === 'undo' || tool === 'reset'
              ? ({ ok: false, reason: 'Nothing poured yet' } as const)
              : E.canPour(d, st.flavour);
      if (!reason.ok) flash(reason.reason);
    }
    S.nope();
  },
  true,
);

function refresh() {
  if (st.screen === 'pour' && st.draft) refreshPour();
  if (st.screen === 'freezer' && st.draft) refreshFreezer();
  if (st.screen === 'decorate' && st.draft) refreshDecorate();
  if (st.screen === 'result' && st.draft) refreshResult();
}

// ---------- main loop ----------

let last = performance.now();
let lastHint = 0;
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (st.screen === 'pour') pourTick(dt);
  if (st.screen === 'freezer') {
    freezerTick(now);
    if (now - lastHint > 100) {
      refreshFreezer();
      lastHint = now;
    }
  }
  if (st.hintUntil && now > st.hintUntil) {
    st.hintUntil = 0;
    refresh();
  }
  if (ctx && cssW > 0) {
    ctx.clearRect(0, 0, cssW, cssH);
    if (st.screen === 'home') drawHome(t);
    if (st.screen === 'event' && st.eventId === 'birthday') drawGift(t);
    if (st.screen === 'counter' && st.order) drawShop(ctx, cssW, cssH, st.order.customerId, 'waiting', t, reduceMotion, hatToday());
    if (st.screen === 'pour' && st.draft) {
      const p = Math.min(1, (now - st.stickAnimStart) / 420);
      const eased = 1 - (1 - p) ** 3;
      drawMould(ctx, { x: 0, y: 0, w: cssW, h: cssH }, st.draft, {
        t,
        pouringFlavour: st.pouring ? st.flavour : null,
        stickProgress: reduceMotion ? 1 : eased,
        frost: 0,
        canvasTop: 0,
      });
    }
    if (st.screen === 'freezer' && st.draft) drawFreezer(t, now);
    if (st.screen === 'decorate' && st.draft) drawDecorate(t, now);
    if (st.screen === 'result' && st.draft) drawResult(t, dt);
  }
  requestAnimationFrame(frame);
}

window.addEventListener('blur', () => stopPour());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopPour();
    commit();
  }
});

applySettings();
(window as unknown as { __frostyMusic: typeof S.musicState }).__frostyMusic = S.musicState;

// Installed web app: work offline and ask the phone to keep the save
const standalonePage = (() => {
  try {
    return window.top === window.self && window.isSecureContext && location.protocol !== 'file:';
  } catch {
    return false;
  }
})();
if (standalonePage && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {
    /* offline play unavailable; the game still works online */
  });
  void navigator.storage?.persist?.().catch(() => false);
}

document.addEventListener('pointerdown', () => {
  S.unlockAudio();
  if (save.settings.music) S.startMusicIfOn();
});
go('home');
void connectCloud((newer) => {
  save = newer;
  st.draft = newer.activeDraft;
  st.order = newer.activeOrder;
  applySettings();
  if (st.screen === 'home') go('home');
});
requestAnimationFrame(frame);
