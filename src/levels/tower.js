import { rng } from '../sim/rng.js';

export const TOWER_STEPS = 130;
export const FLOAT_START = -5;
/** Lava height at time t. It waits a moment, then climbs faster and faster. */
export const lavaAt = (t) => FLOAT_START + (t < 4 ? 0 : (t - 4) * 0.55 + (t - 4) ** 2 * 0.0042);

/** A fresh spiral of stepping stones for every seed, harder the higher you go. */
export function towerLevel(seed) {
  const r = rng(seed);
  const parts = [{ k: 'block', p: [0, -0.5, 7.5], s: [6, 1, 5], c: 9 }, { k: 'start', p: [0, 0.1, 7.5], s: [2, 0.2, 2], c: 8, y: 90 }];
  const path = [0];
  let a = 0, y = 0, gapFrom = 3.0;
  for (let i = 0; i < TOWER_STEPS; i++) {
    const hard = Math.min(1, i / 80), roll = r();
    const w = r.range(3.2, 3.8) - hard * 0.9, radius = r.range(6.8, 8.2);
    const k = i % 12 === 11 ? 'block' : roll < 0.22 + hard * 0.14 ? 'faller' : roll < 0.55 ? 'barrel' : 'deck';
    const s = i % 12 === 11 ? [5, 0.8, 4] : k === 'barrel' ? [w, 1.2, w] : k === 'faller' ? [w, 0.4, w] : [w, 0.7, w];
    const gap = r.range(1.4, 2) + hard * 0.8;
    a += (gapFrom + gap + Math.max(s[0], s[2]) / 2) / 7.5;
    y += r.range(0.7, 1.05) + hard * 0.35;
    gapFrom = Math.max(s[0], s[2]) / 2;
    const part = { k, p: [Math.sin(a) * radius, y - s[1] / 2, Math.cos(a) * radius], s, c: r.pick([0, 1, 2, 4, 5, 6, 7]), y: a * 180 / Math.PI };
    if (hard > 0.15 && i % 12 !== 11 && k === 'deck' && r() < 0.4) part.m = { a: 'y', d: 0.4, T: r.range(3, 5), o: r() };
    path.push(parts.length); parts.push(part);
    if (r() < 0.35) parts.push({ k: 'coin', p: [part.p[0], y + 1.1, part.p[2]], s: [1, 1, 1], c: 2 });
  }
  const top = parts[path.at(-1)]; top.s = [4, 0.8, 4]; delete top.m;
  parts.push({ k: 'finish', p: [top.p[0], y + 1.7, top.p[2]], s: [4, 3.4, 1.6], c: 2, y: top.y });
  return { name: 'Lava Climb', theme: 'lava', floor: false, kill: -100, parts, path };
}
