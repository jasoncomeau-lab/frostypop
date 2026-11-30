// Seasonal events, driven by the phone's own date (works offline).
// Rules: event items can only be got while the event is on, they are kept
// forever, nothing is lost for missing a day, and nothing costs real money.

import { hasItem, item, type EventId } from './items.ts';
import type { PlayerSave } from './save.ts';

export type Reward = { kind: 'item'; id: string } | { kind: 'coins'; amount: number };

export interface Ymd {
  y: number;
  m: number; // 1–12
  d: number;
}

export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Easter Sunday for a year (Gregorian calendar, Anonymous algorithm). */
export function easterSunday(y: number): Ymd {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { y, m: month, d: day };
}

export function addDays(v: Ymd, n: number): Ymd {
  const t = new Date(Date.UTC(v.y, v.m - 1, v.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

export const dateText = (v: Ymd) => `${v.d} ${MONTHS[v.m - 1]}`;

export interface EventDef {
  id: EventId;
  name: string;
  /** First and last day (inclusive) of the event that starts in `year`. */
  window(year: number): { start: Ymd; end: Ymd };
  /** Calendar doors: door n opens on the event's nth day. */
  calendar?: Reward[];
  calendarTitle?: string;
  doorWord?: string;
  calendarHint?: string;
  /** Short line for the home banner. */
  banner: string;
  /** A one-off gift box that opens on a set day. */
  gift?: { opens(year: number): Ymd; rewards: Reward[] };
  orderBonus: number;
  orderWords: string[];
  hat: 'santa' | 'party' | 'hearts' | 'bunny' | 'witch';
  special?: { customer: string; greeting: string; days(year: number): Ymd[] };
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
    calendarTitle: 'Advent calendar',
    doorWord: 'door',
    calendarHint: 'A new door every day until the 24th. Missed one? Open it any time before 6 January.',
    banner: 'Christmas at Frosty Pop',
    orderBonus: 10,
    orderWords: ['Jingle Swirl', 'Snowy Sparkle', 'Merry Twist', 'Tinsel Dream', 'Holly Splash', 'Sleigh Blast'],
    hat: 'santa',
    special: {
      customer: 'Santa',
      greeting: 'Ho ho ho!',
      days: (y) => [
        { y, m: 12, d: 24 },
        { y, m: 12, d: 25 },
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
    banner: 'Happy birthday week!',
    orderBonus: 10,
    orderWords: ['Party Swirl', 'Birthday Blast', 'Candle Sparkle', 'Cake Dream'],
    hat: 'party',
  },
  {
    id: 'valentine',
    name: 'Valentine’s',
    window: (y) => ({ start: { y, m: 2, d: 7 }, end: { y, m: 2, d: 14 } }),
    calendar: [
      give('rose-raspberry'),
      coins(20),
      give('heart-sprinkles'),
      coins(30),
      give('heart-stick'),
      give('face-kiss'),
      coins(30),
      give('love-hearts'),
    ],
    calendarTitle: 'Love notes',
    doorWord: 'note',
    calendarHint: 'A love note opens every day until Valentine’s Day. Missed one? Open it any time before the 15th.',
    banner: 'Valentine’s at Frosty Pop',
    orderBonus: 10,
    orderWords: ['Sweetheart Swirl', 'Cupid Splash', 'Love Bug Twist', 'Rosy Dream', 'Crush Sparkle'],
    hat: 'hearts',
  },
  {
    id: 'easter',
    name: 'Easter',
    // Palm Sunday to Easter Monday
    window: (y) => ({ start: addDays(easterSunday(y), -7), end: addDays(easterSunday(y), 1) }),
    calendar: [
      coins(20),
      give('mini-eggs'),
      coins(20),
      give('pastel-stick'),
      give('chick'),
      coins(30),
      give('bunny-ears'),
      give('egg'),
      give('spring'),
    ],
    calendarTitle: 'Egg hunt',
    doorWord: 'egg',
    calendarHint: 'A new egg to find every day until Easter Monday. Missed one? It waits for you until then.',
    banner: 'Easter egg hunt',
    orderBonus: 10,
    orderWords: ['Bunny Hop', 'Eggstra Swirl', 'Spring Sparkle', 'Chick Dream', 'Hoppy Twist'],
    hat: 'bunny',
    special: {
      customer: 'Easter Bunny',
      greeting: 'Hop hop!',
      days: (y) => [easterSunday(y), addDays(easterSunday(y), 1)],
    },
  },
  {
    id: 'halloween',
    name: 'Halloween',
    window: (y) => ({ start: { y, m: 10, d: 17 }, end: { y, m: 10, d: 31 } }),
    calendar: [
      give('candy-corn'),
      coins(20),
      give('spooky-stick'),
      coins(20),
      give('ghost'),
      coins(30),
      give('spider-sprinkles'),
      coins(20),
      give('witch-hat'),
      coins(30),
      give('pumpkin-spice'),
      give('face-vampire'),
      coins(30),
      give('haunted'),
      give('pumpkin'),
    ],
    calendarTitle: 'Trick or treat',
    doorWord: 'treat',
    calendarHint: 'A new treat every day until Halloween. Missed one? Grab it any time before the 31st ends.',
    banner: 'Halloween at Frosty Pop',
    orderBonus: 10,
    orderWords: ['Spooky Swirl', 'Monster Mash', 'Ghostly Twist', 'Pumpkin Blast', 'Witchy Dream', 'Batty Splash'],
    hat: 'witch',
    special: { customer: 'Ghost', greeting: 'Boo!', days: (y) => [{ y, m: 10, d: 31 }] },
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

/** The day door n (1-based) opens: the event's nth day. */
export function doorDate(a: ActiveEvent, door: number): Ymd {
  return addDays(a.def.window(a.season).start, door - 1);
}

/** Late doors stay openable until the event ends. */
export function doorState(s: PlayerSave, a: ActiveEvent, door: number, date: Date): DoorState {
  if (progress(s, a).opened.includes(door)) return 'opened';
  return dayNo(ymdOf(date)) >= dayNo(doorDate(a, door)) ? 'ready' : 'locked';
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
  if (state === 'locked') {
    const word = a.def.doorWord ?? 'door';
    return { ok: false, reason: `${word[0].toUpperCase()}${word.slice(1)} ${door} opens on ${dateText(doorDate(a, door))}` };
  }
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
    return { ok: false, reason: `Opens on ${dateText(gift.opens(a.season))}` };
  }
  const out = grant(s, gift.rewards);
  return { ok: true, save: withProgress(out.save, a, { ...progress(s, a), gift: true }), got: out.got };
}

/** Can this seasonal item be bought right now? */
export function canBuySeasonal(id: string, date: Date): { ok: true } | { ok: false; reason: string } {
  const it = item(id);
  if (!it.event) return { ok: true };
  if (it.giftOnly) {
    const where = eventDef(it.event).calendarTitle?.toLowerCase() ?? 'birthday box';
    return { ok: false, reason: `${it.name} is a gift from the ${where}` };
  }
  if (!isActive(it.event, date)) return { ok: false, reason: `${it.name} comes back next ${eventDef(it.event).name}` };
  return { ok: true };
}

/** Is the special customer visiting today? */
export function specialToday(a: ActiveEvent, date: Date): string | null {
  const sp = a.def.special;
  if (!sp) return null;
  const t = ymdOf(date);
  return sp.days(a.season).some((v) => v.m === t.m && v.d === t.d && v.y === t.y) ? sp.customer : null;
}

export function rewardName(r: Reward): string {
  return r.kind === 'coins' ? `${r.amount} coins` : item(r.id).name;
}
