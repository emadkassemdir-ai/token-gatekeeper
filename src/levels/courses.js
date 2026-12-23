/** The three built-in obstacle courses, laid out with a small turtle. */
import { KINDS } from '../sim/parts.js';

const rad = Math.PI / 180;

class Route {
  constructor() { this.parts = []; this.path = []; this.dir = 0; this.at = null; this.y = 0; }
  turn(deg) { this.dir += deg; return this; }
  put(part, onPath = false) { this.parts.push(part); if (onPath) this.path.push(this.parts.length - 1); return part; }
  extent(part) { const a = (this.dir - (part.y || 0)) * rad; return Math.abs(Math.cos(a)) * part.s[2] / 2 + Math.abs(Math.sin(a)) * part.s[0] / 2; }
  /** Next platform: `gap` metres past the last one's edge, top surface raised by `rise`. */
  hop(k, gap, rise, extra = {}) {
    const s = extra.s || KINDS[k].size;
    const part = { k, p: [0, 0, 0], s: [...s], c: extra.c ?? KINDS[k].c, y: this.dir + (extra.yaw || 0) };
    if (extra.m) part.m = { o: 0, ...extra.m };
    if (this.at) {
      const d = this.extent(this.at) + gap + this.extent(part);
      this.y += rise;
      part.p = [this.at.p[0] + Math.sin(this.dir * rad) * d, this.y - s[1] / 2, this.at.p[2] + Math.cos(this.dir * rad) * d];
    } else part.p = [0, -s[1] / 2, 0];
    this.at = part;
    return this.put(part, true);
  }
  over(k, dy, extra = {}) {
    const [x, , z] = this.at.p;
    return this.put({ k, p: [x + (extra.dx || 0), this.y + dy, z + (extra.dz || 0)], s: extra.s || [...KINDS[k].size], c: extra.c ?? KINDS[k].c, y: this.dir, ...(extra.w ? { w: extra.w } : {}) });
  }
  coins(dy = 1) { return this.over('coin', dy); }
  flag() { return this.over('flag', 1.5, { dx: Math.cos(this.dir * rad) * 1.3, dz: -Math.sin(this.dir * rad) * 1.3, s: [4.4, 3, 4.4] }); }
  begin() { this.hop('island', 0, 0, { s: [8, 0.8, 8] }); this.put({ k: 'start', p: [0, 0.1, -1.5], s: [2, 0.2, 2], c: 8 }); }
  end(gap, rise) { this.hop('island', gap, rise, { s: [7, 0.8, 7] }); this.over('finish', 1.7); }
}

function morning() {
  const r = new Route();
  r.begin();
  r.hop('deck', 1.5, 0.4, { c: 0 }); r.hop('deck', 1.8, 0.6, { c: 4 }); r.coins();
  r.hop('deck', 2, 0.6, { c: 2 }); r.hop('barrel', 1.8, 0.6, { c: 7 }); r.turn(35);
  r.hop('barrel', 2, 0.7, { c: 5 }); r.hop('island', 2, 0.4); r.flag();
  r.hop('beam', 0.6, 0.1, { c: 2 }); r.coins(); r.turn(40);
  r.hop('deck', 1.4, 0.5, { c: 6 }); r.hop('deck', 2.2, 0.9, { c: 1 }); r.hop('deck', 2.2, 0.9, { c: 3 });
  r.hop('island', 1.8, 0.3); r.flag(); r.turn(45);
  r.hop('block', 2.2, 0, { s: [3.4, 0.6, 3.4], c: 5, m: { a: 'y', d: 0.9, T: 4 } }); r.coins(2.2);
  r.hop('deck', 2, 0.6, { c: 0 }); r.hop('faller', 1.8, 0.3); r.hop('faller', 1.8, 0.3); r.coins();
  r.hop('faller', 1.8, 0.3); r.turn(40);
  r.hop('island', 1.8, 0.3); r.flag();
  r.hop('barrel', 1.8, 1, { c: 0, s: [2.6, 2, 2.6] }); r.hop('barrel', 1.8, 1.1, { c: 2, s: [2.6, 2, 2.6] }); r.coins();
  r.hop('barrel', 1.8, 1.1, { c: 4, s: [2.6, 2, 2.6] });
  r.end(2, 0.5);
  return { name: 'Morning Hop', theme: 'sky', medal: [32, 50, 85], r };
}

function sunset() {
  const r = new Route();
  r.begin();
  r.hop('block', 2, 0.3, { s: [3, 0.6, 3], c: 0 }); r.hop('block', 2.6, 0.6, { s: [2.6, 0.6, 2.6], c: 8 });
  r.hop('block', 2.6, 0.6, { s: [2.6, 0.6, 2.6], c: 0 }); r.coins(); r.turn(-40);
  r.hop('block', 2.4, 0.2, { s: [10, 1, 10], c: 8 }); r.over('spinner', 0.42, { w: 1.3 }); r.flag();
  r.turn(-30);
  r.hop('faller', 2, 0.4); r.hop('faller', 2.4, 0.5); r.hop('faller', 2.4, 0.5); r.coins();
  r.hop('island', 2, 0.3); r.flag(); r.turn(60);
  r.hop('block', 2.4, 0, { s: [3.2, 0.6, 3.2], c: 5, m: { a: 'y', d: 1.2, T: 5 } });
  r.hop('block', 2.6, 0.4, { s: [3.2, 0.6, 3.2], c: 7, m: { a: 'y', d: 1.2, T: 5, o: 0.5 } }); r.coins(2.4);
  r.hop('beam', 2, 0.3, { c: 0 }); r.turn(50);
  r.hop('island', 1.6, 0.4); r.flag();
  r.hop('lava', 0.02, 0, { s: [5, 0.6, 2.2] }); r.path.pop(); // a lava moat to clear
  r.hop('block', 0.02, 0.1, { s: [5, 1, 3], c: 8 });
  r.hop('barrel', 2.4, 1.2, { c: 3 }); r.coins(); r.hop('barrel', 2.6, 1.2, { c: 1 }); r.turn(40);
  r.hop('block', 2.6, 0.4, { s: [10, 1, 10], c: 8 }); r.over('spinner', 0.42, { w: -1.7 }); r.flag();
  r.hop('deck', 2.4, 0.9, { c: 6 }); r.hop('deck', 2.6, 1, { c: 4 });
  r.end(2.4, 0.5);
  return { name: 'Sunset Sprint', theme: 'sunset', medal: [36, 55, 95], r };
}

function night() {
  const r = new Route();
  r.begin();
  r.hop('barrel', 2.4, 0.9, { s: [2.2, 2, 2.2], c: 5 }); r.hop('barrel', 2.8, 1, { s: [2.2, 2, 2.2], c: 2 }); r.coins();
  r.hop('barrel', 2.8, 1, { s: [2.2, 2, 2.2], c: 0 }); r.turn(50);
  r.hop('beam', 1.6, 0.3, { c: 5, s: [0.8, 0.8, 9] }); r.hop('beam', 2.2, 0.4, { c: 7, s: [0.8, 0.8, 9] }); r.coins();
  r.hop('island', 1.6, 0.3); r.flag(); r.turn(-60);
  r.hop('block', 2.2, 0.2, { s: [3.4, 0.6, 3.4], c: 4, m: { a: 'x', d: 2.2, T: 5 } });
  r.hop('block', 2.8, 0.5, { s: [3.4, 0.6, 3.4], c: 1, m: { a: 'x', d: 2.2, T: 5, o: 0.25 } }); r.coins();
  r.hop('island', 2.2, 0.4); r.flag(); r.turn(-45);
  r.hop('faller', 2.8, 0.7, { s: [2.4, 0.4, 2.4] }); r.hop('faller', 3, 0.7, { s: [2.4, 0.4, 2.4] });
  r.hop('faller', 3, 0.7, { s: [2.4, 0.4, 2.4] }); r.coins(); r.hop('faller', 3, 0.7, { s: [2.4, 0.4, 2.4] });
  r.hop('block', 2.4, 0.4, { s: [11, 1, 11], c: 6 }); r.over('spinner', 0.42, { w: 1.6, s: [0.6, 0.6, 9] }); r.flag(); r.turn(70);
  r.hop('deck', 2.4, 0.8, { c: 6 }); r.hop('barrel', 2.8, 1.2, { s: [2.2, 2, 2.2], c: 7 });
  r.hop('block', 2.6, 0.4, { s: [3, 0.6, 3], c: 3, m: { a: 'y', d: 1.4, T: 4 } }); r.coins(2.8);
  r.hop('island', 2.4, 0.8); r.flag(); r.turn(40);
  r.hop('barrel', 3, 1.2, { s: [2, 2, 2], c: 0 }); r.hop('barrel', 3, 1.3, { s: [2, 2, 2], c: 1 }); r.hop('barrel', 3, 1.3, { s: [2, 2, 2], c: 2 });
  r.end(2.8, 0.6);
  return { name: 'Night Shift', theme: 'night', medal: [42, 65, 110], r };
}

export const COURSES = [morning(), sunset(), night()].map(({ name, theme, medal, r }) => ({
  name, theme, medal, floor: false, kill: -9, parts: r.parts, path: r.path
}));
