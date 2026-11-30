import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEMS,
  MOULDS,
  addTopping,
  bite,
  canFreeze,
  canInsertStick,
  chooseMould,
  clearToppings,
  createDraft,
  evaluate,
  finish,
  REGULAR_LOCKED,
  SEASONAL_ITEMS,
  activeEvents,
  doorState,
  openDoor,
  openGift,
  giftState,
  canBuySeasonal,
  EVENTS,
  RARE_ITEMS,
  packBackup,
  unpackBackup,
  describeBackup,
  easterSunday,
  doorDate,
  OWNED_SWAP_COINS,
  saveToGallery,
  deleteFromGallery,
  duplicateAsDraft,
  resetProgress,
  MAX_GALLERY,
  finishFreeze,
  reopen,
  resizeLastTopping,
  generateOrder,
  insertStick,
  insideSilhouette,
  item,
  maxLayers,
  newSave,
  normaliseOnLoad,
  parseSave,
  pour,
  purchase,
  resetPour,
  seeded,
  serve,
  setCoating,
  startFreeze,
  startPouring,
  starsFor,
  totalUnits,
  undoPour,
  undoTopping,
  unmould,
  type Draft,
  type Order,
  type Result,
} from '../src/engine/index.ts';

function must(r: Result): Draft {
  if (!r.ok) throw new Error(`Refused: ${r.code} – ${r.reason}`);
  return r.draft;
}

function pouring(mouldId = 'classic'): Draft {
  let d = createDraft({ id: 'd1', mouldId });
  d = must(startPouring(d));
  return d;
}

function readyToDecorate(mouldId: string, layers: [string, number][]): Draft {
  let d = pouring(mouldId);
  for (const [f, u] of layers) d = must(pour(d, f, u));
  d = must(insertStick(d));
  d = must(startFreeze(d));
  d = must(finishFreeze(d));
  return must(unmould(d));
}

const berrySunset: Order = {
  id: 'berry-sunset',
  name: 'Berry Sunset',
  customerId: 'Poppy',
  mouldId: 'rocket',
  layers: [
    { flavourId: 'strawberry', units: 50 },
    { flavourId: 'mango', units: 50 },
  ],
  coatingId: 'white-choc',
  coverage: 'half',
  toppingIds: ['rainbow-sprinkles'],
  expert: false,
};

// ---------- catalogue ----------

test('catalogue: 21 free items, 48 year-round to unlock (14 rare), 5,665 coins for everything', () => {
  assert.equal(ITEMS.filter((i) => i.free).length, 21);
  assert.equal(REGULAR_LOCKED.length, 48);
  assert.equal(
    REGULAR_LOCKED.reduce((s, i) => s + i.cost, 0),
    5665,
  );
  assert.equal(REGULAR_LOCKED.filter((i) => !i.rare).reduce((s, i) => s + i.cost, 0), 2325);
  assert.equal(SEASONAL_ITEMS.filter((i) => i.event === 'christmas').length, 13);
  assert.equal(SEASONAL_ITEMS.filter((i) => i.event === 'birthday').length, 4);
  assert.equal(SEASONAL_ITEMS.filter((i) => i.event === 'valentine').length, 6);
  assert.equal(SEASONAL_ITEMS.filter((i) => i.event === 'easter').length, 8);
  assert.equal(SEASONAL_ITEMS.filter((i) => i.event === 'halloween').length, 11);
  const free = ITEMS.filter((i) => i.free && i.category === 'flavour').map((i) => i.name);
  assert.deepEqual(free, ['Apple', 'Banana', 'Berry', 'Cherry', 'Candy']);
});

test('every item id is unique', () => {
  const ids = ITEMS.map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length, ids.filter((id, i) => ids.indexOf(id) !== i).join(', '));
});

test('every mould has a silhouette', () => {
  for (const m of ITEMS.filter((i) => i.category === 'mould')) assert.ok(MOULDS[m.id], m.id);
});

// ---------- pouring ----------

test('fill never exceeds 100', () => {
  let d = pouring();
  d = must(pour(d, 'cherry', 150));
  assert.equal(totalUnits(d), 100);
  const again = pour(d, 'cherry', 10);
  assert.equal(again.ok, false);
});

test('same flavour merges; a new flavour starts a new layer', () => {
  let d = pouring();
  d = must(pour(d, 'cherry', 20));
  d = must(pour(d, 'cherry', 10));
  d = must(pour(d, 'banana', 10));
  assert.deepEqual(d.layers, [
    { flavourId: 'cherry', units: 30 },
    { flavourId: 'banana', units: 10 },
  ]);
});

test('four layers at most; at the limit only the last flavour can be extended', () => {
  let d = pouring();
  for (const f of ['apple', 'banana', 'berry', 'cherry']) d = must(pour(d, f, 10));
  const fifth = pour(d, 'candy', 10);
  assert.equal(fifth.ok, false);
  assert.equal(!fifth.ok && fifth.code, 'layers');
  d = must(pour(d, 'cherry', 10));
  assert.equal(d.layers.length, 4);
  assert.equal(d.layers[3].units, 20);
});

test('undo removes the last layer and pulls the stick; reset clears everything', () => {
  let d = pouring();
  d = must(pour(d, 'apple', 60));
  d = must(pour(d, 'berry', 40));
  d = must(insertStick(d));
  d = must(undoPour(d));
  assert.equal(d.layers.length, 1);
  assert.equal(d.stickInserted, false);
  d = must(resetPour(d));
  assert.equal(d.layers.length, 0);
});

test('stick needs a full mould; freeze needs the stick', () => {
  let d = pouring();
  d = must(pour(d, 'apple', 90));
  const stick = canInsertStick(d);
  assert.equal(!stick.ok && stick.reason, 'Fill the mould first');
  assert.equal(canFreeze(d).ok, false);
  d = must(pour(d, 'apple', 10));
  const freeze = canFreeze(d);
  assert.equal(!freeze.ok && freeze.reason, 'Put the stick in first');
  d = must(insertStick(d));
  assert.equal(canFreeze(d).ok, true);
});

test('changing mould after pouring needs confirmation and empties the mould', () => {
  let d = pouring('classic');
  d = must(pour(d, 'apple', 30));
  const asked = chooseMould(d, 'heart');
  assert.equal(!asked.ok && asked.code, 'confirm');
  d = must(chooseMould(d, 'heart', true));
  assert.equal(d.mouldId, 'heart');
  assert.equal(d.layers.length, 0);
});

test('frozen layers cannot be changed', () => {
  const d = readyToDecorate('classic', [['apple', 100]]);
  assert.equal(pour(d, 'apple', 10).ok, false);
  assert.equal(undoPour(d).ok, false);
  assert.equal(chooseMould(d, 'heart', true).ok, false);
});

test('a draft saved mid-freeze resumes as frozen', () => {
  let d = pouring();
  d = must(pour(d, 'apple', 100));
  d = must(insertStick(d));
  d = must(startFreeze(d));
  assert.equal(normaliseOnLoad(d).stage, 'frozen');
});

// ---------- decorating ----------

test('toppings must land on the pop, 20 at most, with undo and clear', () => {
  let d = readyToDecorate('classic', [['cherry', 100]]);
  const off = addTopping(d, 'candy-stars', 0.01, 0.01);
  assert.equal(!off.ok && off.code, 'outside');
  for (let i = 0; i < 20; i++) d = must(addTopping(d, 'candy-stars', 0.5, 0.5));
  assert.equal(addTopping(d, 'candy-stars', 0.5, 0.5).ok, false);
  d = must(undoTopping(d));
  assert.equal(d.toppings.length, 19);
  d = must(clearToppings(d));
  assert.equal(d.toppings.length, 0);
});

test('silhouettes: a middle point is inside, a corner is outside', () => {
  const inner: Record<string, [number, number]> = {
    classic: [0.5, 0.5],
    rocket: [0.5, 0.5],
    heart: [0.5, 0.5],
    star: [0.5, 0.55],
    twin: [0.5, 0.85],
    cat: [0.5, 0.5],
    dino: [0.5, 0.6],
    arch: [0.5, 0.7],
  };
  for (const [id, [x, y]] of Object.entries(inner)) {
    assert.ok(insideSilhouette(id, x, y), `${id} middle`);
  }
  for (const id of ['classic', 'rocket', 'heart', 'star']) {
    assert.ok(!insideSilhouette(id, 0.02, 0.02), `${id} corner`);
  }
});

test('eating takes five bites; a bitten pop cannot go back to decorating', () => {
  let d = readyToDecorate('classic', [['cherry', 100]]);
  d = must(finish(d));
  d = must(reopen(d));
  assert.equal(d.stage, 'decorate');
  d = must(finish(d));
  for (let i = 0; i < 5; i++) d = must(bite(d));
  assert.equal(bite(d).ok, false);
  assert.equal(reopen(d).ok, false);
});

test('faces and stickers can be resized within limits', () => {
  let d = readyToDecorate('classic', [['cherry', 100]]);
  d = must(addTopping(d, 'face-happy', 0.5, 0.4));
  for (let i = 0; i < 10; i++) d = must(resizeLastTopping(d, 1.3));
  assert.equal(d.toppings[0].scale, 1.6);
  for (let i = 0; i < 10; i++) d = must(resizeLastTopping(d, 0.7));
  assert.equal(d.toppings[0].scale, 0.6);
});

// ---------- scoring ----------

test('Berry Sunset with only the coating wrong: 90 points, 3 stars, 40 coins', () => {
  let d = readyToDecorate('rocket', [
    ['strawberry', 50],
    ['mango', 50],
  ]);
  d = must(setCoating(d, 'milk-choc', 'half'));
  d = must(addTopping(d, 'rainbow-sprinkles', 0.5, 0.4));
  const e = evaluate(d, berrySunset);
  assert.equal(e.score, 90);
  assert.equal(e.stars, 3);
  assert.equal(e.coins, 40);
  assert.deepEqual(
    e.criteria.filter((c) => !c.met).map((c) => c.key),
    ['coating'],
  );
});

test('a perfect Berry Sunset scores 100', () => {
  let d = readyToDecorate('rocket', [
    ['strawberry', 55],
    ['mango', 45],
  ]);
  d = must(setCoating(d, 'white-choc', 'half'));
  d = must(addTopping(d, 'rainbow-sprinkles', 0.5, 0.4));
  d = must(addTopping(d, 'face-happy', 0.5, 0.6)); // extras are allowed
  assert.equal(evaluate(d, berrySunset).score, 100);
});

test('star thresholds', () => {
  assert.deepEqual(
    [0, 39, 40, 59, 60, 79, 80, 100].map(starsFor),
    [0, 0, 1, 1, 2, 2, 3, 3],
  );
});

test('no toppings requested means none allowed; no coating means none', () => {
  const plain: Order = { ...berrySunset, coatingId: null, coverage: 'none', toppingIds: [] };
  let d = readyToDecorate('rocket', [
    ['strawberry', 50],
    ['mango', 50],
  ]);
  assert.equal(evaluate(d, plain).score, 100);
  d = must(addTopping(d, 'coconut', 0.5, 0.5));
  assert.equal(evaluate(d, plain).criteria.find((c) => c.key === 'toppings')!.met, false);
});

test('expert orders need amounts within 5 units, normal within 10', () => {
  const d = readyToDecorate('rocket', [
    ['strawberry', 57],
    ['mango', 43],
  ]);
  const prop = (o: Order) => evaluate(d, o).criteria.find((c) => c.key === 'proportions')!.met;
  assert.equal(prop(berrySunset), true);
  assert.equal(prop({ ...berrySunset, expert: true }), false);
});

// ---------- coins ----------

test('serving pays once per attempt; a second Serve pays nothing', () => {
  let d = readyToDecorate('rocket', [
    ['strawberry', 50],
    ['mango', 50],
  ]);
  d = { ...d, attemptId: 'a1', orderId: berrySunset.id };
  const first = serve(newSave(), d, berrySunset);
  // right mould, flavours and amounts but no coating or sprinkles: 70 points, 2 stars
  assert.equal(first.evaluation.score, 70);
  assert.equal(first.paid, 30);
  assert.equal(first.save.coins, 30);
  const second = serve(first.save, d, berrySunset);
  assert.equal(second.paid, 0);
  assert.equal(second.save.coins, first.save.coins);
  assert.equal(second.save.completedOrders, 1);
});

test('zero stars still earns 10 coins', () => {
  let d = readyToDecorate('classic', [['apple', 100]]);
  d = { ...d, attemptId: 'a2' };
  const out = serve(newSave(), d, berrySunset);
  assert.equal(out.evaluation.stars, 0);
  assert.equal(out.paid, 10);
});

test('buying: never below zero, never twice', () => {
  let s = newSave();
  const poor = purchase(s, 'mango');
  assert.equal(poor.ok, false);
  assert.equal(!poor.ok && poor.reason, 'You need 50 more coins');
  s = { ...s, coins: 60 };
  const bought = purchase(s, 'mango');
  assert.ok(bought.ok);
  if (bought.ok) {
    assert.equal(bought.save.coins, 10);
    assert.equal(purchase({ ...bought.save, coins: 500 }, 'mango').ok, false);
  }
  assert.equal(purchase(s, 'apple').ok, false); // already free
});

test('a saved game comes back with its order, draft and coins; a mid-freeze pop resumes frozen', () => {
  let d = pouring('rocket');
  d = must(pour(d, 'cherry', 100));
  d = must(insertStick(d));
  d = must(startFreeze(d));
  const order = generateOrder(seeded(3), newSave(), 'o1');
  const s = { ...newSave(), coins: 70, activeDraft: d, activeOrder: order, rewardedAttempts: ['a1'] };
  const back = parseSave(JSON.stringify(s));
  assert.equal(back.coins, 70);
  assert.deepEqual(back.activeOrder, order);
  assert.equal(back.activeDraft?.stage, 'frozen');
  assert.deepEqual(back.rewardedAttempts, ['a1']);
});

test('gallery: saves unbitten, never twice, up to the limit; copies come back ready to decorate', () => {
  let d = readyToDecorate('heart', [['berry', 60], ['candy', 40]]);
  d = must(addTopping(d, 'face-wink', 0.5, 0.45));
  d = must(finish(d));
  d = must(bite(d));
  let s = newSave();
  const first = saveToGallery(s, d, 'g1', 1000);
  assert.ok(first.ok);
  if (!first.ok) return;
  s = first.save;
  assert.equal(s.gallery[0].bites, 0);
  assert.equal(s.gallery[0].toppings.length, 1);
  assert.equal(saveToGallery(s, d, 'g2', 1001).ok, false);
  const copy = duplicateAsDraft(s.gallery[0], 'd2');
  assert.equal(copy.stage, 'decorate');
  assert.equal(copy.mode, 'creative');
  assert.deepEqual(copy.layers, d.layers);
  assert.equal('sourceId' in copy, false);
  assert.equal(deleteFromGallery(s, 'g1').gallery.length, 0);
  const full = { ...s, gallery: Array.from({ length: MAX_GALLERY }, (_, i) => ({ ...s.gallery[0], id: `x${i}`, sourceId: `x${i}` })) };
  const other = { ...d, id: 'other' };
  assert.equal(saveToGallery(full, other, 'g3', 1).ok, false);
  assert.equal(saveToGallery(s, { ...d, id: 'unfinished', stage: 'decorate' }, 'g4', 1).ok, false);
});

test('reset progress keeps settings and nothing else', () => {
  const s = { ...newSave(), coins: 300, completedOrders: 9, unlocked: [...newSave().unlocked, 'mango'] };
  s.settings = { ...s.settings, music: false };
  const r = resetProgress(s);
  assert.equal(r.coins, 0);
  assert.equal(r.completedOrders, 0);
  assert.equal(r.unlocked.includes('mango'), false);
  assert.equal(r.settings.music, false);
});

test('a broken save falls back to a fresh one', () => {
  assert.equal(parseSave('{not json').coins, 0);
  assert.equal(parseSave(null).unlocked.length, 21);
  const kept = parseSave(JSON.stringify({ ...newSave(), coins: 120 }));
  assert.equal(kept.coins, 120);
});

// ---------- orders ----------

test('generated orders follow every rule', () => {
  for (const completed of [0, 5, 15]) {
    for (const expert of [false, true]) {
      const save = { ...newSave(), completedOrders: completed };
      save.settings = { ...save.settings, expert };
      const rng = seeded(completed * 10 + (expert ? 1 : 0));
      for (let i = 0; i < 300; i++) {
        const o = generateOrder(rng, save, `o${i}`);
        const amounts = o.layers.map((l) => l.units);
        assert.equal(
          amounts.reduce((a, b) => a + b, 0),
          100,
        );
        assert.ok(amounts.every((u) => u > 0 && u % 10 === 0));
        assert.ok(o.layers.length <= maxLayers(completed, expert));
        if (expert) assert.equal(o.layers.length, 4);
        o.layers.forEach((l, j) => {
          if (j > 0) assert.notEqual(l.flavourId, o.layers[j - 1].flavourId);
        });
        const used = [o.mouldId, ...o.layers.map((l) => l.flavourId), ...o.toppingIds];
        if (o.coatingId) used.push(o.coatingId);
        for (const id of used) assert.ok(save.unlocked.includes(id), `${id} not owned`);
        assert.equal(o.coatingId === null, o.coverage === 'none');
        assert.ok(item(o.layers[0].flavourId));
      }
    }
  }
});

test('layer limit grows at 5 and 15 completed orders', () => {
  assert.deepEqual(
    [0, 4, 5, 14, 15].map((n) => maxLayers(n, false)),
    [2, 2, 3, 3, 4],
  );
  assert.equal(maxLayers(0, true), 4);
});

// ---------- seasons ----------

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12);
const ids = (date: Date) => activeEvents(date).map((a) => `${a.def.id}-${a.season}`);

test('season dates: Christmas 1 Dec to 6 Jan, birthday week 5 to 11 Dec, birthday listed first', () => {
  assert.deepEqual(ids(day(2026, 11, 30)), []);
  assert.deepEqual(ids(day(2026, 12, 1)), ['christmas-2026']);
  assert.deepEqual(ids(day(2026, 12, 4)), ['christmas-2026']);
  assert.deepEqual(ids(day(2026, 12, 5)), ['birthday-2026', 'christmas-2026']);
  assert.deepEqual(ids(day(2026, 12, 11)), ['birthday-2026', 'christmas-2026']);
  assert.deepEqual(ids(day(2026, 12, 12)), ['christmas-2026']);
  assert.deepEqual(ids(day(2027, 1, 6)), ['christmas-2026']);
  assert.deepEqual(ids(day(2027, 1, 7)), []);
  assert.equal(activeEvents(day(2026, 12, 1))[0].daysLeft, 37);
  assert.equal(activeEvents(day(2027, 1, 6))[0].daysLeft, 1);
});

test('every calendar and gift reward is a real seasonal item or coins', () => {
  for (const e of EVENTS) {
    for (const r of [...(e.calendar ?? []), ...(e.gift?.rewards ?? [])]) {
      if (r.kind === 'item') assert.equal(item(r.id).event, e.id, r.id);
    }
  }
  assert.equal(EVENTS.find((e) => e.id === 'christmas')!.calendar!.length, 24);
  // every gift-only Christmas item is behind a door
  const doors = EVENTS.find((e) => e.id === 'christmas')!.calendar!.filter((r) => r.kind === 'item').map((r) => (r as { id: string }).id);
  for (const i of SEASONAL_ITEMS.filter((x) => x.event === 'christmas' && x.giftOnly)) assert.ok(doors.includes(i.id), i.id);
});

test('advent doors open on their day, stay openable late, once each, and close after the event', () => {
  const xmas = (d: Date) => activeEvents(d).find((a) => a.def.id === 'christmas')!;
  let s = newSave();
  const d3 = day(2026, 12, 3);
  assert.equal(doorState(s, xmas(d3), 3, d3), 'ready');
  assert.equal(doorState(s, xmas(d3), 4, d3), 'locked');
  const r1 = openDoor(s, xmas(d3), 1, d3);
  assert.ok(r1.ok);
  if (!r1.ok) return;
  s = r1.save;
  assert.ok(s.unlocked.includes('santa-hat'));
  assert.equal(openDoor(s, xmas(d3), 1, d3).ok, false);
  const early = openDoor(s, xmas(d3), 4, d3);
  assert.equal(!early.ok && early.reason, 'Door 4 opens on 4 December');
  // missed every day until 5 Jan: door 24 still opens
  const jan5 = day(2027, 1, 5);
  const late = openDoor(s, xmas(jan5), 24, jan5);
  assert.ok(late.ok);
  if (late.ok) assert.ok(late.save.unlocked.includes('tree'));
  // after 6 Jan the event is gone; the items stay
  assert.deepEqual(activeEvents(day(2027, 1, 7)), []);
  assert.equal(openDoor(s, xmas(d3), 5, day(2027, 1, 7)).ok, false);
  assert.ok(s.unlocked.includes('santa-hat'));
});

test('a door holding something already owned gives coins instead', () => {
  const d = day(2026, 12, 3);
  const a = activeEvents(d).find((x) => x.def.id === 'christmas')!;
  const s = { ...newSave(), unlocked: [...newSave().unlocked, 'holly'] };
  const r = openDoor(s, a, 3, d);
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.save.coins, OWNED_SWAP_COINS);
    assert.deepEqual(r.got, [{ kind: 'coins', amount: OWNED_SWAP_COINS }]);
  }
});

test('birthday box opens on the 8th (or later that week), once a year', () => {
  const bday = (d: Date) => activeEvents(d).find((a) => a.def.id === 'birthday')!;
  let s = newSave();
  const d7 = day(2026, 12, 7);
  assert.equal(giftState(s, bday(d7), d7), 'locked');
  assert.equal(openGift(s, bday(d7), d7).ok, false);
  const d9 = day(2026, 12, 9);
  const r = openGift(s, bday(d9), d9);
  assert.ok(r.ok);
  if (!r.ok) return;
  s = r.save;
  assert.equal(s.coins, 100);
  for (const id of ['birthday-cake', 'confetti', 'crown', 'party']) assert.ok(s.unlocked.includes(id), id);
  assert.equal(openGift(s, bday(d9), d9).ok, false);
  const next = day(2027, 12, 8);
  const again = openGift(s, bday(next), next);
  assert.ok(again.ok);
  if (again.ok) assert.equal(again.save.coins, 100 + 100 + 4 * OWNED_SWAP_COINS);
});

test('seasonal shop items sell only during their event; gift items never sell', () => {
  const rich = { ...newSave(), coins: 1000 };
  assert.ok(purchase(rich, 'gingerbread', day(2026, 12, 10)).ok);
  const after = purchase(rich, 'gingerbread', day(2027, 2, 1));
  assert.equal(!after.ok && after.reason, 'Gingerbread comes back next Christmas');
  assert.equal(purchase(rich, 'santa-hat', day(2026, 12, 10)).ok, false);
  assert.equal(canBuySeasonal('crown', day(2026, 12, 8)).ok, false);
  assert.ok(purchase(rich, 'mango', day(2027, 2, 1)).ok);
});

test('holiday orders: festive name, +10 bonus paid once, only owned items, Santa on Christmas Eve', () => {
  const d = day(2026, 12, 24);
  const active = activeEvents(d);
  const save = { ...newSave(), unlocked: [...newSave().unlocked, 'holly', 'santa-hat'] };
  const rng = seeded(7);
  let santa = 0;
  let festiveTopping = 0;
  for (let i = 0; i < 200; i++) {
    const o = generateOrder(rng, save, `x${i}`, active, d);
    assert.equal(o.bonus, 10);
    assert.equal(o.event, 'christmas');
    assert.ok(EVENTS[0].orderWords.includes(o.name));
    for (const id of [o.mouldId, ...o.layers.map((l) => l.flavourId), ...o.toppingIds]) assert.ok(save.unlocked.includes(id));
    if (o.customerId === 'Santa') santa++;
    if (o.toppingIds.some((t) => t === 'holly' || t === 'santa-hat')) festiveTopping++;
  }
  assert.ok(santa > 50, `Santa visited ${santa} times`);
  assert.ok(festiveTopping > 40);
  const plain = generateOrder(seeded(1), save, 'p', [], day(2026, 6, 1));
  assert.equal(plain.bonus, undefined);
  // the bonus is paid with the stars, once
  let dft = readyToDecorate('classic', [['apple', 100]]);
  dft = { ...must(finish(dft)), attemptId: 'b1' };
  const order: Order = { ...berrySunset, bonus: 10 };
  const first = serve(newSave(), dft, order);
  assert.equal(first.paid, 20); // 0 stars = 10, plus 10 bonus
  assert.equal(serve(first.save, dft, order).paid, 0);
});

test('Easter Sunday is right for known years', () => {
  const want: Record<number, string> = { 2025: '4-20', 2026: '4-5', 2027: '3-28', 2028: '4-16', 2029: '4-1', 2030: '4-21', 2031: '4-13' };
  for (const [y, md] of Object.entries(want)) {
    const e = easterSunday(Number(y));
    assert.equal(`${e.m}-${e.d}`, md, y);
  }
});

test('every calendar has one door per day, every gift-only item is behind a door', () => {
  for (const e of EVENTS.filter((x) => x.calendar)) {
    for (const y of [2026, 2027, 2028, 2029]) {
      const { start, end } = e.window(y);
      const days = Math.round((Date.UTC(end.y, end.m - 1, end.d) - Date.UTC(start.y, start.m - 1, start.d)) / 86400000) + 1;
      // Christmas: 24 doors, then catch-up days until 6 January; the others: a door a day
      if (e.id === 'christmas') assert.equal(e.calendar!.length, 24);
      else assert.equal(e.calendar!.length, days, `${e.id} ${y}`);
    }
    const inDoors = e.calendar!.filter((r) => r.kind === 'item').map((r) => (r as { id: string }).id);
    for (const i of SEASONAL_ITEMS.filter((x) => x.event === e.id && x.giftOnly)) assert.ok(inDoors.includes(i.id), `${e.id}: ${i.id}`);
  }
});

test('the other holidays: dates, doors and special visitors', () => {
  const on = (d: Date) => activeEvents(d).map((a) => a.def.id);
  assert.deepEqual(on(day(2027, 2, 6)), []);
  assert.deepEqual(on(day(2027, 2, 7)), ['valentine']);
  assert.deepEqual(on(day(2027, 2, 14)), ['valentine']);
  assert.deepEqual(on(day(2027, 2, 15)), []);
  // Easter 2027 is 28 March: Palm Sunday 21 March to Easter Monday 29 March
  assert.deepEqual(on(day(2027, 3, 20)), []);
  assert.deepEqual(on(day(2027, 3, 21)), ['easter']);
  assert.deepEqual(on(day(2027, 3, 29)), ['easter']);
  assert.deepEqual(on(day(2027, 3, 30)), []);
  // Easter 2029 crosses from March into April (1 April): doors keep counting days
  const e29 = activeEvents(day(2029, 3, 31)).find((a) => a.def.id === 'easter')!;
  assert.deepEqual(doorDate(e29, 9), { y: 2029, m: 4, d: 2 });
  assert.deepEqual(on(day(2027, 10, 16)), []);
  assert.deepEqual(on(day(2027, 10, 31)), ['halloween']);
  assert.deepEqual(on(day(2027, 11, 1)), []);

  const v = activeEvents(day(2027, 2, 9)).find((a) => a.def.id === 'valentine')!;
  const shut = openDoor(newSave(), v, 4, day(2027, 2, 9));
  assert.equal(!shut.ok && shut.reason, 'Note 4 opens on 10 February');
  const open3 = openDoor(newSave(), v, 3, day(2027, 2, 9));
  assert.ok(open3.ok && open3.save.unlocked.includes('heart-sprinkles'));

  const rng = seeded(11);
  const easterSun = day(2027, 3, 28);
  const hall = day(2027, 10, 31);
  const who = (d: Date) => Array.from({ length: 60 }, (_, i) => generateOrder(rng, newSave(), `o${i}`, activeEvents(d), d).customerId);
  assert.ok(who(easterSun).includes('Easter Bunny'));
  assert.ok(who(hall).includes('Ghost'));
  assert.ok(!who(day(2027, 3, 25)).includes('Easter Bunny'));
  assert.equal(canBuySeasonal('witch-hat', hall).ok, false);
  assert.ok(canBuySeasonal('candy-corn', hall).ok);
  assert.equal(canBuySeasonal('candy-corn', day(2027, 12, 1)).ok, false);
});

// ---------- backup codes ----------

async function richSave() {
  let d = readyToDecorate('heart', [['cherry', 40], ['candy', 60]]);
  d = must(addTopping(d, 'face-hearts', 0.5, 0.45));
  d = must(finish(d));
  const saved = saveToGallery({ ...newSave(), coins: 345, completedOrders: 12 }, d, 'g1', 1);
  assert.ok(saved.ok);
  if (!saved.ok) throw new Error();
  return {
    ...saved.save,
    unlocked: [...saved.save.unlocked, 'mango', 'santa-hat'],
    events: { 'christmas-2026': { opened: [1, 2, 3], gift: false } },
    settings: { ...saved.save.settings, music: false, expert: true },
  };
}

test('a backup code brings back everything, compressed or plain', async () => {
  const s = await richSave();
  for (const compress of [true, false]) {
    const code = await packBackup(s, 1234, compress);
    assert.ok(code.startsWith(compress ? 'FROSTYPOP.1.z.' : 'FROSTYPOP.1.j.'));
    const back = await unpackBackup(code);
    assert.ok(back.ok);
    if (!back.ok) return;
    assert.equal(back.madeAt, 1234);
    assert.equal(back.save.coins, 345);
    assert.equal(back.save.completedOrders, 12);
    assert.ok(back.save.unlocked.includes('mango') && back.save.unlocked.includes('santa-hat'));
    assert.equal(back.save.gallery.length, 1);
    assert.equal(back.save.gallery[0].toppings[0].id, 'face-hearts');
    assert.deepEqual(back.save.events['christmas-2026'].opened, [1, 2, 3]);
    assert.equal(back.save.settings.expert, true);
    assert.equal(describeBackup(back.save), '345 coins · 12 orders served · 1 saved pop');
  }
  const z = await packBackup(s, 1, true);
  const j = await packBackup(s, 1, false);
  assert.ok(z.length < j.length, 'compressed code is shorter');
});

test('a backup code survives line breaks and spaces from Notes', async () => {
  const code = await packBackup(await richSave(), 1);
  const wrapped = code.match(/.{1,40}/g)!.join('\n  ') + '  \n';
  const back = await unpackBackup(' ' + wrapped);
  assert.ok(back.ok);
});

test('a damaged or wrong code is refused with a clear reason', async () => {
  const code = await packBackup(await richSave(), 1);
  const cut = await unpackBackup(code.slice(0, code.length - 30) + code.slice(-8));
  assert.equal(cut.ok, false);
  const short = await unpackBackup(code.slice(0, -20));
  assert.equal(!short.ok && short.reason, 'Part of the code is missing. Copy the whole code again.');
  const typo = code.replace(/\.([A-Za-z0-9_-])/, (m, c) => '.' + (c === 'A' ? 'B' : 'A'));
  assert.equal((await unpackBackup(typo)).ok, false);
  const other = await unpackBackup('hello there');
  assert.equal(!other.ok && other.reason, 'That doesn’t look like a Frosty Pop backup code');
  const newer = await unpackBackup(code.replace('FROSTYPOP.1.', 'FROSTYPOP.2.'));
  assert.equal(!newer.ok && newer.reason, 'This code is from a newer version of the game');
});

test('pay-once records stay small over a long time', () => {
  let s = newSave();
  for (let i = 0; i < 150; i++) {
    let d = readyToDecorate('classic', [['apple', 100]]);
    d = { ...must(finish(d)), attemptId: `a${i}` };
    s = serve(s, d, berrySunset).save;
  }
  assert.equal(s.rewardedAttempts.length, 100);
  assert.equal(s.completedOrders, 150);
});

test('music style defaults to the new tracks and is kept in saves and backups', async () => {
  assert.equal(newSave().settings.musicStyle, 'tracks');
  const old = parseSave(JSON.stringify({ schemaVersion: 1, coins: 5, settings: { music: true } }));
  assert.equal(old.settings.musicStyle, 'tracks');
  const classic = { ...newSave(), settings: { ...newSave().settings, musicStyle: 'classic' as const } };
  assert.equal(parseSave(JSON.stringify(classic)).settings.musicStyle, 'classic');
  const back = await unpackBackup(await packBackup(classic, 1));
  assert.ok(back.ok && back.save.settings.musicStyle === 'classic');
});

test('rare chase items: two in every section, each pricier than anything normal in its section', () => {
  const cats = ['flavour', 'topping', 'face', 'coating', 'mould', 'stick', 'background'] as const;
  assert.equal(RARE_ITEMS.length, 14);
  for (const c of cats) {
    const rares = RARE_ITEMS.filter((i) => i.category === c);
    assert.equal(rares.length, 2, c);
    const normalMax = Math.max(...ITEMS.filter((i) => i.category === c && !i.rare).map((i) => i.cost));
    for (const r of rares) {
      assert.ok(r.cost > normalMax, `${r.id} ${r.cost} > ${normalMax}`);
      assert.equal(r.event, undefined);
      assert.ok(!r.free);
    }
  }
  for (const m of ['crown-mould', 'diamond']) assert.ok(MOULDS[m], m);
  const rich = { ...newSave(), coins: 400 };
  const bought = purchase(rich, 'crown-mould', day(2027, 6, 1));
  assert.ok(bought.ok && bought.save.coins === 0);
  const poor = purchase({ ...newSave(), coins: 150 }, 'galaxy');
  assert.equal(!poor.ok && poor.reason, 'You need 50 more coins');
});
