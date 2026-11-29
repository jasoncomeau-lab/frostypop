// Order generation. Orders only ask for things the player already owns.

import { itemsIn, item } from './items.ts';
import type { Coverage } from './draft.ts';
import type { Order } from './scoring.ts';
import type { PlayerSave } from './save.ts';
import { specialToday, type ActiveEvent } from './events.ts';

export type Rng = () => number;

/** Small seeded RNG so orders are reproducible in tests. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(rng: Rng, xs: T[]): T => xs[Math.floor(rng() * xs.length)];

export const CUSTOMERS = ['Poppy', 'Milo', 'Juniper', 'Ollie', 'Hazel', 'Remy', 'Ivy', 'Kai'];
const NAME_WORDS = ['Sunset', 'Swirl', 'Dream', 'Splash', 'Sparkle', 'Twist', 'Breeze', 'Blast'];

/** Most layers an order may have: 2 at first, 3 after 5 orders, 4 after 15. */
export function maxLayers(completedOrders: number, expert: boolean): number {
  if (expert || completedOrders >= 15) return 4;
  if (completedOrders >= 5) return 3;
  return 2;
}

/** Positive multiples of 10 that add up to 100. */
export function splitHundred(rng: Rng, parts: number): number[] {
  const cuts = new Set<number>();
  while (cuts.size < parts - 1) cuts.add(10 * (1 + Math.floor(rng() * 9)));
  const sorted = [...cuts].sort((a, b) => a - b);
  const bounds = [0, ...sorted, 100];
  return bounds.slice(1).map((b, i) => b - bounds[i]);
}

export function generateOrder(
  rng: Rng,
  save: PlayerSave,
  id: string,
  active: ActiveEvent[] = [],
  date: Date = new Date(),
): Order {
  const expert = save.settings.expert;
  const owned = (cat: Parameters<typeof itemsIn>[0]) =>
    itemsIn(cat).filter((i) => save.unlocked.includes(i.id));

  const flavours = owned('flavour').map((i) => i.id);
  const most = Math.min(maxLayers(save.completedOrders, expert), flavours.length > 1 ? 4 : 1);
  const count = expert ? most : 1 + Math.floor(rng() * most);

  const chosen: string[] = [];
  for (let i = 0; i < count; i++) {
    const prev = chosen[i - 1];
    chosen.push(pick(rng, flavours.filter((f) => f !== prev)));
  }
  const amounts = splitHundred(rng, count);

  const coverage = pick<Coverage>(rng, ['none', 'half', 'full']);
  const coatingId = coverage === 'none' ? null : pick(rng, owned('coating')).id;

  const decorations = [...owned('topping'), ...owned('face')].map((i) => i.id);
  const ev = active[0];
  const wanted = Math.floor(rng() * 3); // 0, 1 or 2 required
  const toppingIds: string[] = [];
  // a seasonal order likes a seasonal decoration she already owns
  const festive = ev ? decorations.filter((d) => item(d).event === ev.def.id) : [];
  if (wanted > 0 && festive.length && rng() < 0.6) toppingIds.push(pick(rng, festive));
  while (toppingIds.length < wanted) {
    const t = pick(rng, decorations);
    if (!toppingIds.includes(t)) toppingIds.push(t);
  }

  const special = ev ? specialToday(ev, date) : null;
  const customerId = special && rng() < 0.5 ? special : pick(rng, CUSTOMERS);

  return {
    id,
    name: ev ? pick(rng, ev.def.orderWords) : `${item(chosen[0]).name} ${pick(rng, NAME_WORDS)}`,
    customerId,
    ...(ev ? { bonus: ev.def.orderBonus, event: ev.def.id } : {}),
    mouldId: pick(rng, owned('mould')).id,
    layers: chosen.map((flavourId, i) => ({ flavourId, units: amounts[i] })),
    coatingId,
    coverage,
    toppingIds,
    expert,
  };
}
