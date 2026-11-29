// The in-progress pop and every rule for changing it.
// Pure functions: each takes a draft and returns a new one, or a refusal
// with a friendly reason the screen can show ("Fill the mould first").

import { insideSilhouette } from './moulds.ts';
import { item } from './items.ts';

export const MOULD_UNITS = 100;
export const MAX_LAYERS = 4;
export const MAX_TOPPINGS = 20;
export const POUR_RATE = 25; // units per second while Pour is held
export const TAP_POUR = 10; // units per tap of +10
export const FREEZE_SECONDS = 3;
export const BITES_TO_FINISH = 5;

export type Mode = 'creative' | 'order';
export type Stage = 'mould' | 'pour' | 'freezing' | 'frozen' | 'decorate' | 'result';
export type Coverage = 'none' | 'half' | 'full';

export interface Layer {
  flavourId: string;
  units: number;
}

export interface PlacedTopping {
  id: string;
  x: number; // pop space, 0..1
  y: number; // pop space, 0..1
  scale: number;
  rot: number; // degrees
}

export interface Draft {
  id: string;
  mode: Mode;
  mouldId: string;
  stickId: string;
  stickInserted: boolean;
  layers: Layer[];
  stage: Stage;
  coatingId: string | null;
  coverage: Coverage;
  toppings: PlacedTopping[];
  backgroundId: string;
  bites: number;
  orderId: string | null;
  attemptId: string | null;
}

export type Refusal = { ok: false; code: string; reason: string };
export type Result = { ok: true; draft: Draft } | Refusal;
export type Check = { ok: true } | Refusal;

const ok = (draft: Draft): Result => ({ ok: true, draft });
const no = (code: string, reason: string): Refusal => ({ ok: false, code, reason });
const yes: Check = { ok: true };

export function createDraft(opts: {
  id: string;
  mode?: Mode;
  mouldId?: string;
  stickId?: string;
  orderId?: string | null;
  attemptId?: string | null;
}): Draft {
  return {
    id: opts.id,
    mode: opts.mode ?? 'creative',
    mouldId: opts.mouldId ?? 'classic',
    stickId: opts.stickId ?? 'plain',
    stickInserted: false,
    layers: [],
    stage: 'mould',
    coatingId: null,
    coverage: 'none',
    toppings: [],
    backgroundId: 'kitchen',
    bites: 0,
    orderId: opts.orderId ?? null,
    attemptId: opts.attemptId ?? null,
  };
}

export function totalUnits(d: Draft): number {
  return d.layers.reduce((s, l) => s + l.units, 0);
}

export function isFull(d: Draft): boolean {
  return totalUnits(d) >= MOULD_UNITS;
}

const beforeFreeze = (d: Draft) => d.stage === 'mould' || d.stage === 'pour';

// ---------- Stage 1: mould and stick ----------

/**
 * Choose a mould. Changing shape after pouring resets the layers, so it is
 * refused with code 'confirm' unless the player has confirmed.
 */
export function chooseMould(d: Draft, mouldId: string, confirmed = false): Result {
  if (!beforeFreeze(d)) return no('frozen', 'The pop is already frozen');
  if (mouldId === d.mouldId) return ok(d);
  if (d.layers.length > 0 && !confirmed) {
    return no('confirm', 'Changing the mould empties it. Start again?');
  }
  return ok({ ...d, mouldId, layers: [], stickInserted: false });
}

export function chooseStick(d: Draft, stickId: string): Result {
  if (!beforeFreeze(d)) return no('frozen', 'The pop is already frozen');
  return ok({ ...d, stickId });
}

export function startPouring(d: Draft): Result {
  if (!beforeFreeze(d)) return no('frozen', 'The pop is already frozen');
  return ok({ ...d, stage: 'pour' });
}

// ---------- Stage 2: pour ----------

export function canPour(d: Draft, flavourId: string): Check {
  if (d.stage !== 'pour') return no('stage', 'Pick a mould first');
  if (isFull(d)) return no('full', 'The mould is full');
  const last = d.layers[d.layers.length - 1];
  if (d.layers.length >= MAX_LAYERS && last && last.flavourId !== flavourId) {
    return no(
      'layers',
      `Four layers is the most. Pour more ${item(last.flavourId).name} or undo a layer.`,
    );
  }
  return yes;
}

/** Pour whole units of a flavour. Clamped so the mould never exceeds 100. */
export function pour(d: Draft, flavourId: string, units: number): Result {
  const check = canPour(d, flavourId);
  if (!check.ok) return check;
  const amount = Math.min(Math.floor(units), MOULD_UNITS - totalUnits(d));
  if (amount <= 0) return ok(d);
  const layers = d.layers.map((l) => ({ ...l }));
  const last = layers[layers.length - 1];
  if (last && last.flavourId === flavourId) last.units += amount;
  else layers.push({ flavourId, units: amount });
  return ok({ ...d, layers, stickInserted: false });
}

export function undoPour(d: Draft): Result {
  if (d.stage !== 'pour') return no('stage', 'Nothing to undo');
  if (d.layers.length === 0) return no('empty', 'Nothing to undo');
  return ok({ ...d, layers: d.layers.slice(0, -1), stickInserted: false });
}

export function resetPour(d: Draft): Result {
  if (d.stage !== 'pour') return no('stage', 'Nothing to reset');
  return ok({ ...d, layers: [], stickInserted: false });
}

// ---------- Stage 3: stick ----------

export function canInsertStick(d: Draft): Check {
  if (d.stage !== 'pour') return no('stage', 'Pour first');
  if (!isFull(d)) return no('not-full', 'Fill the mould first');
  if (d.stickInserted) return no('done', 'The stick is in');
  return yes;
}

export function insertStick(d: Draft): Result {
  const check = canInsertStick(d);
  if (!check.ok) return check;
  return ok({ ...d, stickInserted: true });
}

// ---------- Stage 4: freeze ----------

export function canFreeze(d: Draft): Check {
  if (d.stage !== 'pour') return no('stage', 'Pour first');
  if (!isFull(d)) return no('not-full', 'Fill the mould first');
  if (!d.stickInserted) return no('no-stick', 'Put the stick in first');
  return yes;
}

export function startFreeze(d: Draft): Result {
  const check = canFreeze(d);
  if (!check.ok) return check;
  return ok({ ...d, stage: 'freezing' });
}

export function finishFreeze(d: Draft): Result {
  if (d.stage !== 'freezing') return no('stage', 'Not in the freezer');
  return ok({ ...d, stage: 'frozen' });
}

export function unmould(d: Draft): Result {
  if (d.stage !== 'frozen') return no('stage', 'Freeze it first');
  return ok({ ...d, stage: 'decorate' });
}

// ---------- Stage 5: decorate ----------

export function setCoating(d: Draft, coatingId: string | null, coverage: Coverage): Result {
  if (d.stage !== 'decorate') return no('stage', 'Unmould the pop first');
  if (coverage === 'none') return ok({ ...d, coatingId: null, coverage: 'none' });
  if (!coatingId) return no('coating', 'Pick a coating');
  return ok({ ...d, coatingId, coverage });
}

export function addTopping(
  d: Draft,
  toppingId: string,
  x: number,
  y: number,
  scale = 1,
  rot = 0,
): Result {
  if (d.stage !== 'decorate') return no('stage', 'Unmould the pop first');
  if (d.toppings.length >= MAX_TOPPINGS) return no('max', 'Twenty toppings is the most');
  if (!insideSilhouette(d.mouldId, x, y)) return no('outside', 'Place it on the pop');
  const s = Math.min(1.6, Math.max(0.6, scale));
  return ok({ ...d, toppings: [...d.toppings, { id: toppingId, x, y, scale: s, rot }] });
}

export function resizeLastTopping(d: Draft, factor: number): Result {
  if (d.stage !== 'decorate' || d.toppings.length === 0) return no('empty', 'Nothing to resize');
  const toppings = d.toppings.map((t) => ({ ...t }));
  const last = toppings[toppings.length - 1];
  last.scale = Math.min(1.6, Math.max(0.6, last.scale * factor));
  return ok({ ...d, toppings });
}

export function undoTopping(d: Draft): Result {
  if (d.stage !== 'decorate' || d.toppings.length === 0) return no('empty', 'Nothing to undo');
  return ok({ ...d, toppings: d.toppings.slice(0, -1) });
}

export function clearToppings(d: Draft): Result {
  if (d.stage !== 'decorate') return no('stage', 'Nothing to clear');
  return ok({ ...d, toppings: [] });
}

export function setBackground(d: Draft, backgroundId: string): Result {
  if (d.stage !== 'decorate' && d.stage !== 'result') return no('stage', 'Decorate first');
  return ok({ ...d, backgroundId });
}

// ---------- Stage 6–7: finish and eat ----------

export function finish(d: Draft): Result {
  if (d.stage !== 'decorate') return no('stage', 'Decorate first');
  return ok({ ...d, stage: 'result' });
}

export function bite(d: Draft): Result {
  if (d.stage !== 'result') return no('stage', 'Finish the pop first');
  if (d.bites >= BITES_TO_FINISH) return no('eaten', 'All gone!');
  return ok({ ...d, bites: d.bites + 1 });
}

export const isEaten = (d: Draft) => d.bites >= BITES_TO_FINISH;

/** From the result screen back to decorating, as long as nobody has bitten it. */
export function reopen(d: Draft): Result {
  if (d.stage !== 'result') return no('stage', 'Nothing to reopen');
  if (d.bites > 0) return no('bitten', "You've started eating it!");
  return ok({ ...d, stage: 'decorate' });
}

/** Going back from decorate never returns to pouring once frozen. */
export function backStage(d: Draft): Stage | 'home' {
  switch (d.stage) {
    case 'mould':
      return 'home';
    case 'pour':
      return 'mould';
    case 'freezing':
    case 'frozen':
    case 'decorate':
      return 'decorate';
    case 'result':
      return 'decorate';
  }
}

/** A draft saved mid-freeze resumes as frozen. */
export function normaliseOnLoad(d: Draft): Draft {
  return d.stage === 'freezing' ? { ...d, stage: 'frozen' } : d;
}
