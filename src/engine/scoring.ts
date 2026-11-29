// Order evaluation: five independent pass/fail criteria, 0–100 points.

import type { Coverage, Draft, Layer } from './draft.ts';

export interface Order {
  id: string;
  name: string;
  customerId: string;
  mouldId: string;
  layers: Layer[]; // in pour order
  coatingId: string | null;
  coverage: Coverage;
  toppingIds: string[];
  expert: boolean;
  /** Seasonal orders pay extra coins on top of the stars. */
  bonus?: number;
  event?: string;
}

export type CriterionKey = 'mould' | 'flavours' | 'proportions' | 'coating' | 'toppings';

export interface Criterion {
  key: CriterionKey;
  label: string;
  max: number;
  points: number;
  met: boolean;
}

export interface Evaluation {
  criteria: Criterion[];
  score: number;
  stars: 0 | 1 | 2 | 3;
  coins: number;
}

export const NORMAL_TOLERANCE = 10;
export const EXPERT_TOLERANCE = 5;

export function starsFor(score: number): 0 | 1 | 2 | 3 {
  if (score >= 80) return 3;
  if (score >= 60) return 2;
  if (score >= 40) return 1;
  return 0;
}

export function coinsFor(stars: number): number {
  return 10 + 10 * stars;
}

export function evaluate(d: Draft, order: Order): Evaluation {
  const tolerance = order.expert ? EXPERT_TOLERANCE : NORMAL_TOLERANCE;

  const mould = d.mouldId === order.mouldId;

  const flavours =
    d.layers.length === order.layers.length &&
    d.layers.every((l, i) => l.flavourId === order.layers[i].flavourId);

  const proportions =
    d.layers.length === order.layers.length &&
    d.layers.every((l, i) => Math.abs(l.units - order.layers[i].units) <= tolerance);

  const coating =
    d.coverage === order.coverage && (d.coverage === 'none' || d.coatingId === order.coatingId);

  const placed = new Set(d.toppings.map((t) => t.id));
  const toppings =
    order.toppingIds.length === 0
      ? d.toppings.length === 0
      : order.toppingIds.every((id) => placed.has(id));

  const rows: [CriterionKey, string, number, boolean][] = [
    ['mould', 'Mould', 20, mould],
    ['flavours', 'Flavours', 30, flavours],
    ['proportions', 'Proportions', 20, proportions],
    ['coating', 'Coating', 10, coating],
    ['toppings', 'Toppings', 20, toppings],
  ];
  const criteria = rows.map(([key, label, max, met]) => ({
    key,
    label,
    max,
    met,
    points: met ? max : 0,
  }));
  const score = criteria.reduce((s, c) => s + c.points, 0);
  const stars = starsFor(score);
  return { criteria, score, stars, coins: coinsFor(stars) };
}
