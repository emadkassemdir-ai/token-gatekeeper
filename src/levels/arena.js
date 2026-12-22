export const ARENA = 19;
/** Picnic-table arena for jam tag. */
export function arenaLevel() {
  const parts = [{ k: 'start', p: [0, 0.1, 8], s: [2, 0.2, 2], c: 8, y: 180 }];
  const add = (k, p, s, c, more) => parts.push({ k, p, s, c, ...more });
  for (let i = 0; i < 16; i++) {                         // a ring of blocks for a fence
    const a = (i / 16) * Math.PI * 2;
    add('block', [Math.sin(a) * 21, 2.5, Math.cos(a) * 21], [8.7, 5, 1.4], [0, 8][i % 2], { y: a * 180 / Math.PI });
  }
  add('spool', [0, 1, 0], [6, 2, 6], 2); add('ramp', [0, 0.82, 5.9], [3, 0.4, 6.4], 3, { x: 18 });
  add('ramp', [0, 0.82, -5.9], [3, 0.4, 6.4], 3, { x: -18 });
  add('book', [10, 0.6, 5], [5, 1.2, 3.4], 5, { y: 25 }); add('book', [10.4, 1.7, 5.2], [4, 1, 3], 6, { y: 5 });
  add('book', [-10, 0.6, -5], [5, 1.2, 3.4], 0, { y: 25 }); add('book', [-10.4, 1.7, -5.2], [4, 1, 3], 4, { y: 5 });
  add('cushion', [-10, 0.4, 7], [3.4, 0.8, 3.4], 7); add('cushion', [10, 0.4, -7], [3.4, 0.8, 3.4], 7);
  add('pencil', [0, 0.5, 13], [1, 1, 9], 2, { y: 90 }); add('pencil', [0, 0.5, -13], [1, 1, 9], 2, { y: 90 });
  add('spool', [14, 0.8, -1], [2.6, 1.6, 2.6], 1); add('spool', [-14, 0.8, 1], [2.6, 1.6, 2.6], 1);
  return { name: 'Jam tag', theme: 'kitchen', floor: true, parts };
}
