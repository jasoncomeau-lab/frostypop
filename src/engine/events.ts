// Seasonal events, driven by the phone's own date (works offline).
// Rules: event items can only be got while the event is on, they are kept
// forever, nothing is lost for missing a day, and nothing costs real money.

import { hasItem, item, type EventId } from './items.ts';
import type { PlayerSave } from './save.ts';

export type Reward = { kind: 'item'; id: string } | { kind: 'coins'; amount: number };

interface Ymd {
  y: number;
  m: number; // 1–12
  d: number;
}

export interface EventDef {
  id: EventId;
  name: string;
  /** First and last day (inclusive) of the event that starts in `year`. */
  window(year: number): { start: Ymd; end: Ymd };
  /** Advent-style doors: door n opens on day n of the start month. */
  calendar?: Reward[];
  /** A one-off gift box that opens on a set day. */
  gift?: { opens(year: number): Ymd; rewards: Reward[] };
  orderBonus: number;
  orderWords: string[];
  hat: 'santa' | 'party';
  special?: { customer: string; days: [number, number][] };
}

const coins = (amount: number): Reward => ({ kind: 'coins', amount });
const give = (id: string): Reward => ({ kind: 'item', id });

/** Coins given instead of an item from a door when it is already owned. */
export const OWNED_SWAP_COINS = 40;

export const EVENTS: EventDef[] = [
  {
    id: 'christmas',
    name: 'Christmas',
    window: (y) => ({ start: { y, m: 12, d: 1 }, end: { y: y + 1, m: 1, d: 6 } }),
    calendar: [
      give('santa-hat'),
      coins(20),
      give('holly'),
      coins(20),
      give('candy-cane-stick'),
      coins(30),
      give('snowflake-sprinkles'),
      coins(30),
      give('antlers'),
      coins(20),
      give('gingerbread'),
      coins(30),
      give('bauble'),
      coins(20),
      give('mini-candy-canes'),
      coins(30),
      give('beach-christmas'),
      coins(20),
      give('pavlova'),
      coins(30),
      give('christmas'),
      coins(30),
      give('candy-cane'),
      give('tree'),
    ],
    orderBonus: 10,
    orderWords: ['Jingle Swirl', 'Snowy Sparkle', 'Merry Twist', 'Tinsel Dream', 'Holly Splash', 'Sleigh Blast'],
    hat: 'santa',
    special: {
      customer: 'Santa',
      days: [
        [12, 24],
        [12, 25],
      ],
    },
  },
  {
    id: 'birthday',
    name: 'Birthday week',
    window: (y) => ({ start: { y, m: 12, d: 5 }, end: { y, m: 12, d: 11 } }),
    gift: {
      opens: (y) => ({ y, m: 12, d: 8 }),
      rewards: [coins(100), give('birthday-cake'), give('confetti'), give('crown'), give('party')],
    },
    orderBonus: 10,
    orderWords: ['Party Swirl', 'Birthday Blast', 'Candle Sparkle', 'Cake Dream'],
    hat: 'party',
  },
];

export interface ActiveEvent {
  def: EventDef;
  /** The year the event started (Christmas that started 1 Dec 2026 is season 2026). */
  season: number;
  daysLeft: number;
}

/** Whole days since 1970 for a local calendar date. */
function dayNo(v: Ymd): number {
  return Math.floor(Date.UTC(v.y, v.m - 1, v.d) / 86400000);
}

const ymdOf = (date: Date): Ymd => ({ y: date.getFullYear(), m: date.getMonth() + 1, d: date.getDate() });

export const eventDef = (id: EventId): EventDef => EVENTS.find((e) => e.id === id) as EventDef;

/** Every event on for this date, birthday first when both are on. */
export function activeEvents(date: Date): ActiveEvent[] {
  const today = dayNo(ymdOf(date));
  const out: ActiveEvent[] = [];
  for (const def of EVENTS) {
    for (const season of [date.getFullYear() - 1, date.getFullYear()]) {
      const { start, end } = def.window(season);
      if (today >= dayNo(start) && today <= dayNo(end)) {
        out.push({ def, season, daysLeft: dayNo(end) - today + 1 });
      }
    }
  }
  return out.sort((a, b) => (a.def.id === 'birthday' ? -1 : b.def.id === 'birthday' ? 1 : 0));
}

export const isActive = (id: EventId, date: Date) => activeEvents(date).some((a) => a.def.id === id);

const key = (a: ActiveEvent) => `${a.def.id}-${a.season}`;

export interface EventProgress {
  opened: number[];
  gift: boolean;
}

export function progress(s: PlayerSave, a: ActiveEvent): EventProgress {
  return s.events[key(a)] ?? { opened: [], gift: false };
}

export type DoorState = 'opened' | 'ready' | 'locked';

/** Door n (1-based) opens on day n of the event's first month; late doors stay openable until the end. */
export function doorState(s: PlayerSave, a: ActiveEvent, door: number, date: Date): DoorState {
  if (progress(s, a).opened.includes(door)) return 'opened';
  const { start } = a.def.window(a.season);
  const opensOn = dayNo({ y: start.y, m: start.m, d: door });
  return dayNo(ymdOf(date)) >= opensOn ? 'ready' : 'locked';
}

export type ClaimResult =
  | { ok: true; save: PlayerSave; got: Reward[] }
  | { ok: false; reason: string };

/** Give rewards; an item already owned turns into coins so no door is ever empty. */
function grant(s: PlayerSave, rewards: Reward[]): { save: PlayerSave; got: Reward[] } {
  let coinsAdded = 0;
  const unlocked = [...s.unlocked];
  const got: Reward[] = [];
  for (const r of rewards) {
    if (r.kind === 'coins') {
      coinsAdded += r.amount;
      got.push(r);
    } else if (hasItem(r.id) && !unlocked.includes(r.id)) {
      unlocked.push(r.id);
      got.push(r);
    } else {
      coinsAdded += OWNED_SWAP_COINS;
      got.push({ kind: 'coins', amount: OWNED_SWAP_COINS });
    }
  }
  return { save: { ...s, coins: s.coins + coinsAdded, unlocked }, got };
}

function withProgress(s: PlayerSave, a: ActiveEvent, p: EventProgress): PlayerSave {
  return { ...s, events: { ...s.events, [key(a)]: p } };
}

export function openDoor(s: PlayerSave, a: ActiveEvent, door: number, date: Date): ClaimResult {
  const cal = a.def.calendar;
  if (!cal || door < 1 || door > cal.length) return { ok: false, reason: 'There is no door there' };
  if (!activeEvents(date).some((x) => key(x) === key(a))) return { ok: false, reason: `${a.def.name} is over` };
  const state = doorState(s, a, door, date);
  if (state === 'opened') return { ok: false, reason: 'Already opened' };
  if (state === 'locked') return { ok: false, reason: `Door ${door} opens on ${door} December` };
  const p = progress(s, a);
  const out = grant(s, [cal[door - 1]]);
  return { ok: true, save: withProgress(out.save, a, { ...p, opened: [...p.opened, door] }), got: out.got };
}

export function giftState(s: PlayerSave, a: ActiveEvent, date: Date): 'opened' | 'ready' | 'locked' | 'none' {
  if (!a.def.gift) return 'none';
  if (progress(s, a).gift) return 'opened';
  return dayNo(ymdOf(date)) >= dayNo(a.def.gift.opens(a.season)) ? 'ready' : 'locked';
}

export function openGift(s: PlayerSave, a: ActiveEvent, date: Date): ClaimResult {
  const gift = a.def.gift;
  if (!gift) return { ok: false, reason: 'No gift here' };
  if (!activeEvents(date).some((x) => key(x) === key(a))) return { ok: false, reason: `${a.def.name} is over` };
  const state = giftState(s, a, date);
  if (state === 'opened') return { ok: false, reason: 'Already opened' };
  if (state === 'locked') {
    const o = gift.opens(a.season);
    return { ok: false, reason: `Opens on ${o.d} December` };
  }
  const out = grant(s, gift.rewards);
  return { ok: true, save: withProgress(out.save, a, { ...progress(s, a), gift: true }), got: out.got };
}

/** Can this seasonal item be bought right now? */
export function canBuySeasonal(id: string, date: Date): { ok: true } | { ok: false; reason: string } {
  const it = item(id);
  if (!it.event) return { ok: true };
  if (it.giftOnly) return { ok: false, reason: `${it.name} is a gift from the ${it.event === 'christmas' ? 'advent calendar' : 'birthday box'}` };
  if (!isActive(it.event, date)) return { ok: false, reason: `${it.name} comes back next ${eventDef(it.event).name}` };
  return { ok: true };
}

/** Is the special customer visiting today? */
export function specialToday(a: ActiveEvent, date: Date): string | null {
  const sp = a.def.special;
  if (!sp) return null;
  const t = ymdOf(date);
  return sp.days.some(([m, d]) => m === t.m && d === t.d) ? sp.customer : null;
}

export function rewardName(r: Reward): string {
  return r.kind === 'coins' ? `${r.amount} coins` : item(r.id).name;
}
