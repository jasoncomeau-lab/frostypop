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

test('catalogue: 21 free items, 35 to unlock, 2,385 coins for everything', () => {
  assert.equal(ITEMS.filter((i) => i.free).length, 21);
  const locked = ITEMS.filter((i) => !i.free);
  assert.equal(locked.length, 35);
  assert.equal(
    locked.reduce((s, i) => s + i.cost, 0),
    2385,
  );
  const free = ITEMS.filter((i) => i.free && i.category === 'flavour').map((i) => i.name);
  assert.deepEqual(free, ['Apple', 'Banana', 'Berry', 'Cherry', 'Candy']);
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
