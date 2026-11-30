// The player's save and the only two ways coins change: serving and buying.
// Both return a whole new save, so coins and the attempt record are always
// written together (no double pay after a crash or a double tap).

import { normaliseOnLoad, type Draft } from './draft.ts';
import { evaluate, type Evaluation, type Order } from './scoring.ts';
import { FREE_ITEM_IDS, hasItem, item } from './items.ts';
import { canBuySeasonal, type EventProgress } from './events.ts';

export const SCHEMA_VERSION = 1;

export type MusicStyle = 'tracks' | 'classic';

export interface Settings {
  music: boolean;
  /** 'tracks' = the ElevenLabs themes, 'classic' = the original music box. */
  musicStyle: MusicStyle;
  sound: boolean;
  haptics: boolean;
  reducedMotion: boolean;
  expert: boolean;
}

/** A finished pop kept in the Gallery, always stored unbitten. */
export interface GalleryPop extends Draft {
  sourceId: string;
  savedAt: number;
}

export const MAX_GALLERY = 48;

export interface PlayerSave {
  schemaVersion: number;
  coins: number;
  unlocked: string[];
  completedOrders: number;
  bestScores: Record<string, number>;
  rewardedAttempts: string[];
  gallery: GalleryPop[];
  activeDraft: Draft | null;
  /** The order on the counter right now; kept until Next Order so Retry works. */
  activeOrder: Order | null;
  /** Seasonal progress, keyed like "christmas-2026". */
  events: Record<string, EventProgress>;
  /** When she last made a backup code (ms), or null for never. */
  lastBackupAt: number | null;
  settings: Settings;
}

export function newSave(): PlayerSave {
  return {
    schemaVersion: SCHEMA_VERSION,
    coins: 0,
    unlocked: [...FREE_ITEM_IDS],
    completedOrders: 0,
    bestScores: {},
    rewardedAttempts: [],
    gallery: [],
    activeDraft: null,
    activeOrder: null,
    events: {},
    lastBackupAt: null,
    settings: { music: true, musicStyle: 'tracks', sound: true, haptics: true, reducedMotion: false, expert: false },
  };
}

export const owns = (s: PlayerSave, id: string) => s.unlocked.includes(id);

export interface ServeOutcome {
  save: PlayerSave;
  evaluation: Evaluation;
  paid: number;
}

export function serve(s: PlayerSave, d: Draft, order: Order): ServeOutcome {
  const evaluation = evaluate(d, order);
  if (!d.attemptId || s.rewardedAttempts.includes(d.attemptId)) {
    return { save: s, evaluation, paid: 0 };
  }
  const best = Math.max(s.bestScores[order.id] ?? 0, evaluation.score);
  const pay = evaluation.coins + (order.bonus ?? 0);
  return {
    save: {
      ...s,
      coins: s.coins + pay,
      completedOrders: s.completedOrders + 1,
      bestScores: { ...s.bestScores, [order.id]: best },
      // only recent attempts matter for pay-once; keep the save small
      rewardedAttempts: [...s.rewardedAttempts, d.attemptId].slice(-100),
    },
    evaluation,
    paid: pay,
  };
}

export type PurchaseResult =
  | { ok: true; save: PlayerSave }
  | { ok: false; reason: string };

export function purchase(s: PlayerSave, itemId: string, date: Date = new Date()): PurchaseResult {
  if (!hasItem(itemId)) return { ok: false, reason: 'That item does not exist' };
  if (owns(s, itemId)) return { ok: false, reason: 'You already have this' };
  const seasonal = canBuySeasonal(itemId, date);
  if (!seasonal.ok) return seasonal;
  const cost = item(itemId).cost;
  if (s.coins < cost) return { ok: false, reason: `You need ${cost - s.coins} more coins` };
  return { ok: true, save: { ...s, coins: s.coins - cost, unlocked: [...s.unlocked, itemId] } };
}

export type SaveResult = { ok: true; save: PlayerSave } | { ok: false; reason: string };

/** Keep a finished pop. Saves the recipe and look, never the bites. */
export function saveToGallery(s: PlayerSave, d: Draft, id: string, now: number): SaveResult {
  if (d.stage !== 'result') return { ok: false, reason: 'Finish the pop first' };
  if (s.gallery.some((g) => g.sourceId === d.id)) return { ok: false, reason: 'Already in your Gallery' };
  if (s.gallery.length >= MAX_GALLERY) {
    return { ok: false, reason: 'Your Gallery is full. Delete one to make room.' };
  }
  const pop: GalleryPop = {
    ...d,
    layers: d.layers.map((l) => ({ ...l })),
    toppings: d.toppings.map((t) => ({ ...t })),
    id,
    sourceId: d.id,
    savedAt: now,
    bites: 0,
    stage: 'result',
    mode: 'creative',
    orderId: null,
    attemptId: null,
  };
  return { ok: true, save: { ...s, gallery: [pop, ...s.gallery] } };
}

export function deleteFromGallery(s: PlayerSave, id: string): PlayerSave {
  return { ...s, gallery: s.gallery.filter((g) => g.id !== id) };
}

/** A new creative pop copied from a saved one, ready to decorate again. */
export function duplicateAsDraft(g: GalleryPop, id: string): Draft {
  const { sourceId: _s, savedAt: _t, ...rest } = g;
  return {
    ...rest,
    id,
    layers: g.layers.map((l) => ({ ...l })),
    toppings: g.toppings.map((t) => ({ ...t })),
    mode: 'creative',
    stage: 'decorate',
    bites: 0,
    orderId: null,
    attemptId: null,
  };
}

/** Start again: coins, unlocks, orders and the Gallery go; settings stay. */
export function resetProgress(s: PlayerSave): PlayerSave {
  return { ...newSave(), settings: { ...s.settings } };
}

/** Parse a stored save; anything unreadable falls back to a fresh save. */
export function parseSave(raw: string | null): PlayerSave {
  if (!raw) return newSave();
  try {
    const data = JSON.parse(raw) as Partial<PlayerSave>;
    if (data.schemaVersion !== SCHEMA_VERSION) return newSave();
    const base = newSave();
    return {
      ...base,
      ...data,
      coins: Math.max(0, Math.floor(Number(data.coins) || 0)),
      unlocked: Array.from(new Set([...(data.unlocked ?? []), ...base.unlocked])).filter(hasItem),
      rewardedAttempts: Array.isArray(data.rewardedAttempts) ? data.rewardedAttempts : [],
      gallery: Array.isArray(data.gallery) ? data.gallery : [],
      activeDraft: data.activeDraft && typeof data.activeDraft === 'object' ? normaliseOnLoad(data.activeDraft) : null,
      activeOrder: data.activeOrder && typeof data.activeOrder === 'object' ? data.activeOrder : null,
      events: data.events && typeof data.events === 'object' ? data.events : {},
      lastBackupAt: typeof data.lastBackupAt === 'number' ? data.lastBackupAt : null,
      settings: { ...base.settings, ...(data.settings ?? {}) },
    };
  } catch {
    return newSave();
  }
}
