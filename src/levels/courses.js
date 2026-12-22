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
  buttons(dy = 1) { return this.over('button', dy); }
  flag() { return this.over('flag', 1.5, { dx: Math.cos(this.dir * rad) * 1.3, dz: -Math.sin(this.dir * rad) * 1.3, s: [4.4, 3, 4.4] }); }
  begin(c) { this.hop('block', 0, 0, { s: [7, 1, 7], c }); this.put({ k: 'start', p: [0, 0.1, -1.5], s: [2, 0.2, 2], c: 8 }); }
  end(gap, rise, c) { this.hop('block', gap, rise, { s: [6, 1, 6], c }); this.over('bell', 1.3); }
}

function shelf() {
  const r = new Route();
  r.begin(5);
  r.hop('book', 1.5, 0.4, { c: 0 }); r.hop('book', 1.8, 0.6, { c: 4 }); r.buttons();
  r.hop('book', 2, 0.6, { c: 2 }); r.hop('spool', 1.8, 0.6, { c: 7 }); r.turn(35);
  r.hop('spool', 2, 0.7, { c: 5 }); r.hop('block', 2, 0.4, { s: [5, 1, 5], c: 8 }); r.flag();
  r.hop('pencil', 0.6, 0.1, { c: 2 }); r.buttons(); r.turn(40);
  r.hop('book', 1.4, 0.5, { c: 6 }); r.hop('book', 2.2, 0.9, { c: 1 }); r.hop('book', 2.2, 0.9, { c: 3 });
  r.hop('block', 1.8, 0.3, { s: [5, 1, 5], c: 8 }); r.flag(); r.turn(45);
  r.hop('block', 2.2, 0, { s: [3.4, 0.6, 3.4], c: 5, m: { a: 'y', d: 0.9, T: 4 } }); r.buttons(2.2);
  r.hop('book', 2, 0.6, { c: 0 }); r.hop('cracker', 1.8, 0.3); r.hop('cracker', 1.8, 0.3); r.buttons();
  r.hop('cracker', 1.8, 0.3); r.turn(40);
  r.hop('block', 1.8, 0.3, { s: [5, 1, 5], c: 8 }); r.flag();
  r.hop('spool', 1.8, 1, { c: 0, s: [2.6, 2, 2.6] }); r.hop('spool', 1.8, 1.1, { c: 2, s: [2.6, 2, 2.6] }); r.buttons();
  r.hop('spool', 1.8, 1.1, { c: 4, s: [2.6, 2, 2.6] });
  r.end(2, 0.5, 0);
  return { name: 'Bookshelf climb', theme: 'room', medal: [32, 50, 85], r };
}

function kitchen() {
  const r = new Route();
  r.begin(2);
  r.hop('block', 2, 0.3, { s: [3, 0.6, 3], c: 0 }); r.hop('block', 2.6, 0.6, { s: [2.6, 0.6, 2.6], c: 8 });
  r.hop('block', 2.6, 0.6, { s: [2.6, 0.6, 2.6], c: 0 }); r.buttons(); r.turn(-40);
  r.hop('block', 2.4, 0.2, { s: [10, 1, 10], c: 8 }); r.over('spoon', 0.42, { w: 1.3 }); r.flag();
  r.turn(-30);
  r.hop('cracker', 2, 0.4); r.hop('cracker', 2.4, 0.5); r.hop('cracker', 2.4, 0.5); r.buttons();
  r.hop('block', 2, 0.3, { s: [5, 1, 5], c: 2 }); r.flag(); r.turn(60);
  r.hop('block', 2.4, 0, { s: [3.2, 0.6, 3.2], c: 5, m: { a: 'y', d: 1.2, T: 5 } });
  r.hop('block', 2.6, 0.4, { s: [3.2, 0.6, 3.2], c: 7, m: { a: 'y', d: 1.2, T: 5, o: 0.5 } }); r.buttons(2.4);
  r.hop('pencil', 2, 0.3, { c: 0 }); r.turn(50);
  r.hop('block', 1.6, 0.4, { s: [5, 1, 5], c: 2 }); r.flag();
  r.hop('jam', 0.02, 0, { s: [5, 0.6, 2.2] }); r.path.pop(); // a jam moat to clear
  r.hop('block', 0.02, 0.1, { s: [5, 1, 3], c: 8 });
  r.hop('spool', 2.4, 1.2, { c: 3 }); r.buttons(); r.hop('spool', 2.6, 1.2, { c: 1 }); r.turn(40);
  r.hop('block', 2.6, 0.4, { s: [10, 1, 10], c: 8 }); r.over('spoon', 0.42, { w: -1.7 }); r.flag();
  r.hop('book', 2.4, 0.9, { c: 6 }); r.hop('book', 2.6, 1, { c: 4 });
  r.end(2.4, 0.5, 2);
  return { name: 'Kitchen dash', theme: 'kitchen', medal: [36, 55, 95], r };
}

function attic() {
  const r = new Route();
  r.begin(6);
  r.hop('spool', 2.4, 0.9, { s: [2.2, 2, 2.2], c: 5 }); r.hop('spool', 2.8, 1, { s: [2.2, 2, 2.2], c: 2 }); r.buttons();
  r.hop('spool', 2.8, 1, { s: [2.2, 2, 2.2], c: 0 }); r.turn(50);
  r.hop('pencil', 1.6, 0.3, { c: 5, s: [0.8, 0.8, 9] }); r.hop('pencil', 2.2, 0.4, { c: 7, s: [0.8, 0.8, 9] }); r.buttons();
  r.hop('block', 1.6, 0.3, { s: [5, 1, 5], c: 9 }); r.flag(); r.turn(-60);
  r.hop('block', 2.2, 0.2, { s: [3.4, 0.6, 3.4], c: 4, m: { a: 'x', d: 2.2, T: 5 } });
  r.hop('block', 2.8, 0.5, { s: [3.4, 0.6, 3.4], c: 1, m: { a: 'x', d: 2.2, T: 5, o: 0.25 } }); r.buttons();
  r.hop('block', 2.2, 0.4, { s: [5, 1, 5], c: 9 }); r.flag(); r.turn(-45);
  r.hop('cracker', 2.8, 0.7, { s: [2.4, 0.4, 2.4] }); r.hop('cracker', 3, 0.7, { s: [2.4, 0.4, 2.4] });
  r.hop('cracker', 3, 0.7, { s: [2.4, 0.4, 2.4] }); r.buttons(); r.hop('cracker', 3, 0.7, { s: [2.4, 0.4, 2.4] });
  r.hop('block', 2.4, 0.4, { s: [11, 1, 11], c: 9 }); r.over('spoon', 0.42, { w: 2, s: [0.6, 0.6, 10] }); r.flag(); r.turn(70);
  r.hop('book', 3, 1.1, { c: 6 }); r.hop('spool', 2.8, 1.2, { s: [2.2, 2, 2.2], c: 7 });
  r.hop('block', 2.6, 0.4, { s: [3, 0.6, 3], c: 3, m: { a: 'y', d: 1.4, T: 4 } }); r.buttons(2.8);
  r.hop('block', 2.4, 0.8, { s: [5, 1, 5], c: 9 }); r.flag(); r.turn(40);
  r.hop('spool', 3, 1.2, { s: [2, 2, 2], c: 0 }); r.hop('spool', 3, 1.3, { s: [2, 2, 2], c: 1 }); r.hop('spool', 3, 1.3, { s: [2, 2, 2], c: 2 });
  r.end(2.8, 0.6, 6);
  return { name: 'Attic after dark', theme: 'attic', medal: [42, 65, 110], r };
}

export const COURSES = [shelf(), kitchen(), attic()].map(({ name, theme, medal, r }) => ({
  name, theme, medal, floor: false, kill: -9, parts: r.parts, path: r.path
}));
