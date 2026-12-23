import test from 'node:test';
import assert from 'node:assert/strict';
import { World, STEP, HEIGHT } from '../src/sim/world.js';
import { PathBot } from '../src/sim/bots.js';
import { cleanLevel, cleanPart, encodeLevel, decodeLevel, MAX_PARTS } from '../src/sim/parts.js';
import { COURSES } from '../src/levels/courses.js';
import { towerLevel, lavaAt } from '../src/levels/tower.js';
import { arenaLevel } from '../src/levels/arena.js';

const run = (w, s, each) => { for (let i = 0; i < s / STEP; i++) { each?.(); w.step(); } };
const box = (over) => ({ k: 'block', p: [0, -0.5, 0], s: [10, 1, 10], c: 0, ...over });

test('a doll lands on a block and stays there', () => {
  const w = new World({ parts: [box()], floor: false }); const b = w.spawnBody(); b.pos.y = 3;
  run(w, 2);
  assert.ok(b.grounded); assert.ok(Math.abs(b.pos.y) < 0.05, `y=${b.pos.y}`);
});
test('a full jump clears two metres; a tap is shorter', () => {
  const peak = (hold) => {
    const w = new World({ parts: [box()], floor: false }); const b = w.spawnBody(); run(w, 0.5);
    b.pressJump(); let top = 0, i = 0;
    run(w, 1, () => { if (!hold && i++ > 4) b.releaseJump(); top = Math.max(top, b.pos.y); });
    return top;
  };
  assert.ok(peak(true) > 1.9 && peak(true) < 2.4, `full ${peak(true)}`); assert.ok(peak(false) < peak(true) - 0.5);
});
test('walls stop you, sliders carry you, ramps hold you', () => {
  let w = new World({ parts: [box({ s: [30, 1, 30] }), box({ p: [5, 2, 0], s: [1, 4, 30] })], floor: false });
  let b = w.spawnBody(); b.move.x = 1; run(w, 3);
  assert.ok(b.pos.x < 4.2, `x=${b.pos.x}`);
  w = new World({ parts: [box({ s: [4, 1, 4], m: { a: 'x', d: 5, T: 6, o: 0 } })], floor: false });
  b = w.spawnBody(); run(w, 1); const ride = b.pos.x - w.solids[0].pos.x; run(w, 9);
  assert.ok(Math.abs(b.pos.x - w.solids[0].pos.x - ride) < 0.1, 'carried by the slider');
  w = new World({ parts: [box({ k: 'ramp', s: [6, 0.4, 12], x: -22 })], floor: false });
  b = w.spawnBody(); b.pos.y = 1.5; run(w, 0.6); const { x, z } = b.pos.clone(); run(w, 2);
  assert.ok(Math.hypot(b.pos.x - x, b.pos.z - z) < 0.05, 'no sliding down a ramp');
});
test('bouncers bounce, lava reports, fallers drop and come back', () => {
  let w = new World({ parts: [box({ k: 'bouncer' })], floor: false }); let b = w.spawnBody(); let top = 0;
  run(w, 2, () => { top = Math.max(top, b.pos.y); }); assert.ok(top > 4.5, `bounce ${top}`);
  w = new World({ parts: [box({ k: 'lava' })], floor: false }); b = w.spawnBody(); run(w, 0.5); assert.ok(b.events.includes('lava'));
  w = new World({ parts: [box({ k: 'faller' })], floor: false }); b = w.spawnBody(); run(w, 1.5);
  assert.ok(w.solids[0].off && b.pos.y < -0.5); run(w, 3.5); assert.ok(!w.solids[0].off);
});

COURSES.forEach((level) => test(`a bot can finish "${level.name}"`, () => {
  const w = new World(level), b = w.spawnBody();
  const solidOf = new Map(w.solids.map((s) => [s.part, s]));
  const path = level.path.map((i) => solidOf.get(level.parts[i])), bot = new PathBot(w, b, path);
  let done = 0, falls = 0; const deaths = {};
  run(w, 240, () => {
    if (done) return;
    bot.think(STEP);
    for (const t of w.touching(b)) { if (t.kind === 'finish') done = w.t; if (t.kind === 'flag') { t.taken = true; b.spawn.copy(b.pos); } }
    if (b.events.some((e) => e === 'fall' || e === 'lava')) { falls++; deaths[bot.i] = (deaths[bot.i] || 0) + 1; b.respawn(); bot.i = 0; }
    b.events.length = 0;
  });
  console.log(`  ${level.name}: ${done.toFixed(1)}s, ${falls} falls`, deaths);
  assert.ok(done, `stopped at piece ${bot.i} of ${path.length}`);
  assert.ok(done < level.medal[2], 'bronze should be reachable');
}));

test('lava towers can be climbed ahead of the lava, whatever the seed', () => {
  const heights = [];
  for (let seed = 1; seed <= 25; seed++) {
    const level = towerLevel(seed), w = new World(level), b = w.spawnBody();
    const solidOf = new Map(w.solids.map((s) => [s.part, s]));
    const bot = new PathBot(w, b, level.path.map((i) => solidOf.get(level.parts[i])));
    let best = 0;
    run(w, 150, () => { if (b.frozen) return; bot.think(STEP); best = Math.max(best, bot.i); if (b.pos.y < lavaAt(w.t) - 0.6) b.frozen = true; });
    heights.push(best);
  }
  heights.sort((a, b) => a - b); console.log('  steps climbed:', heights.join(' '));
  assert.ok(heights[12] >= 30, 'the median run should get well up the tower');
});
test('nothing in the arena traps you at the start', () => {
  const w = new World(arenaLevel()), b = w.spawnBody(); run(w, 1); b.move.x = 1; run(w, 1);
  assert.ok(b.pos.x > 4); assert.ok(b.pos.y < HEIGHT);
});
test('levels survive a share link, and hostile ones are cleaned', async () => {
  const level = cleanLevel({ name: 'Mine', theme: 'night', floor: false, parts: COURSES[0].parts });
  assert.deepEqual(await decodeLevel(await encodeLevel(level)), level);
  assert.equal(cleanPart({ k: 'constructor' }), null); assert.equal(cleanPart({ k: '__proto__' }), null);
  const p = cleanPart({ k: 'block', p: [1e99, NaN, 'x'], s: [-5], c: 99, m: { a: '__proto__' } });
  assert.deepEqual(p, { k: 'block', p: [200, 0, 0], s: [0.2, 1, 4], c: 9 });
  assert.equal(cleanLevel({ parts: Array(5000).fill({ k: 'block' }) }).parts.length, MAX_PARTS);
  await assert.rejects(decodeLevel('not-a-level'), /broken/);
  assert.throws(() => cleanLevel({ parts: [] }), /empty/);
});
test('the factory takes a sensible while to finish', async () => {
  const { SHOP, income, onSale } = await import('../src/games/factoryShop.js');
  const owned = new Set(); let t = 0, cash = 0;
  while (owned.size < SHOP.length) { const next = onSale(owned)[0]; if (cash < next.cost) { const wait = (next.cost - cash) / income(owned); t += wait; cash = next.cost; } cash -= next.cost; owned.add(next.id); t += 5; }
  console.log(`  factory: ${(t / 60).toFixed(1)} min`); assert.ok(t > 240 && t < 900, `${t}s`);
});
