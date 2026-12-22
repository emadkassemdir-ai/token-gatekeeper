/** The peg doll: turned wood, no legs, all waddle. */
import * as THREE from 'three';
import { mesh, rbox, cyl, ball, mat, bare, brass, painted, hex, keep, geos, dispose } from './models.js';
import { outfit, face, label, FACE_NAMES, PATTERN_NAMES } from './textures.js';
import { PALETTE } from '../sim/parts.js';

const TONES = ['#f3cfa0', '#e0ab72', '#c48650', '#9a6038', '#6e4228', '#4b2c1d'];
export const LOOK = { tone: TONES, face: FACE_NAMES, pattern: PATTERN_NAMES };
/** Hats are the only thing buttons buy. */
export const HATS = {
  None: 0, 'Acorn cap': 0, 'Bobble hat': 40, Saucepan: 80, Teacup: 120, 'Paper boat': 160, Flowerpot: 220, Crown: 400
};
const HAT = {
  'Acorn cap'(g) { const c = mesh(keep(geos, 'acorn', () => new THREE.SphereGeometry(0.44, 28, 14, 0, 7, 0, 1.45)), mat('acorn', () => ({ color: '#7d5230', roughness: 1 }))); g.add(c, mesh(cyl(0.05, 0.07, 0.22, 10), mat('acorn', () => ({})), 0, 0.5, 0)); },
  'Bobble hat'(g) { g.add(mesh(keep(geos, 'bob', () => new THREE.SphereGeometry(0.44, 28, 14, 0, 7, 0, 1.4)), painted(5)), mesh(keep(geos, 'cuff', () => new THREE.TorusGeometry(0.41, 0.09, 12, 32).rotateX(Math.PI / 2)), painted(8), 0, 0.09, 0), mesh(ball(0.15), painted(0), 0, 0.53, 0)); },
  Saucepan(g) { const m = mat('pan', () => ({ color: '#b9c2c6', metalness: 0.75, roughness: 0.3 })); g.add(mesh(cyl(0.42, 0.45, 0.42), m, 0, 0.27, 0), mesh(cyl(0.47, 0.47, 0.05), m, 0, 0.07, 0)); const h = mesh(cyl(0.06, 0.06, 0.7, 12), painted(0), 0.76, 0.34, 0); h.rotation.z = Math.PI / 2; g.add(h); },
  Teacup(g) { const cup = mesh(keep(geos, 'cup', () => new THREE.LatheGeometry([[0.5, 0], [0.47, 0.2], [0.36, 0.42], [0.22, 0.5], [0.22, 0.56], [0, 0.56]].map((p) => new THREE.Vector2(...p)), 32)), mat('china', () => ({ color: '#fdf8ee', roughness: 0.15, side: THREE.DoubleSide })), 0, 0.02, 0); const t = keep(geos, 'ear', () => new THREE.TorusGeometry(0.13, 0.035, 10, 24)); g.add(cup, mesh(t, painted(5), 0.54, 0.24, 0), mesh(keep(geos, 'cuprim', () => new THREE.TorusGeometry(0.5, 0.03, 8, 36).rotateX(Math.PI / 2)), painted(5), 0, 0.03, 0)); },
  'Paper boat'(g) {
    const geo = keep(geos, 'boat', () => { const s = new THREE.Shape(); s.moveTo(-0.62, 0.3); s.lineTo(-0.38, 0); s.lineTo(0.38, 0); s.lineTo(0.62, 0.3); s.lineTo(0.2, 0.26); s.lineTo(0, 0.66); s.lineTo(-0.2, 0.26); const e = new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: false }); e.translate(0, 0, -0.23); return e; });
    g.add(mesh(geo, mat('paper', () => ({ color: '#fffaf0', roughness: 1, flatShading: true })), 0, 0.08, 0));
  },
  Flowerpot(g) { const m = mat('terra', () => ({ color: '#c8643a', roughness: 0.95 })); g.add(mesh(cyl(0.33, 0.42, 0.42), m, 0, 0.27, 0), mesh(cyl(0.47, 0.47, 0.14), m, 0, 0.1, 0), mesh(cyl(0.025, 0.025, 0.36, 8), painted(3), 0, 0.64, 0)); for (let i = 0; i < 6; i++) { const p = mesh(ball(0.1, 12), painted(7), Math.cos(i * 1.047) * 0.13, 0.86 + Math.sin(i * 1.047) * 0.13, 0); p.scale.z = 0.5; g.add(p); } g.add(mesh(ball(0.09, 12), painted(2), 0, 0.86, 0.03)); },
  Crown(g) { g.add(mesh(cyl(0.44, 0.42, 0.18), brass(), 0, 0.13, 0)); for (let i = 0; i < 6; i++) { const a = i * 1.047; g.add(mesh(cyl(0.01, 0.14, 0.3, 4), brass(), Math.cos(a) * 0.36, 0.34, Math.sin(a) * 0.36), mesh(ball(0.06, 12), painted([0, 5, 3][i % 3]), Math.cos(a) * 0.36, 0.52, Math.sin(a) * 0.36)); } }
};

export const defaultLook = () => ({ tone: 1, a: 0, b: 8, pattern: 'Stripes', face: 'Cheery', hat: 'None' });
const int = (v, n, d) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
export function cleanLook(l) {
  const d = defaultLook(); l = l && typeof l === 'object' ? l : {};
  return { tone: int(l.tone, TONES.length, d.tone), a: int(l.a, PALETTE.length, d.a), b: int(l.b, PALETTE.length, d.b),
    pattern: PATTERN_NAMES.includes(l.pattern) ? l.pattern : d.pattern, face: FACE_NAMES.includes(l.face) ? l.face : d.face,
    hat: Object.hasOwn(HATS, l.hat) ? l.hat : d.hat };
}
export const randomLook = (r) => ({ tone: Math.floor(r() * 6), a: Math.floor(r() * 10), b: Math.floor(r() * 10), pattern: r.pick(PATTERN_NAMES), face: r.pick(FACE_NAMES), hat: r.pick(Object.keys(HATS)) });
export const EMOTES = ['Wave', 'Spin', 'Bow', 'Dance'];

export class Doll {
  constructor(look, name) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig);
    this.phase = 0; this.squash = 0; this.lean = 0; this.emote = null; this.emoteT = 0; this.airy = 0;
    this.dress(look);
    if (name) { this.tag = label(name); this.tag.position.y = 2.35; this.root.add(this.tag); }
  }
  dress(look) {
    this.look = look = cleanLook(look);
    if (this.fig) dispose(this.fig);
    const fig = this.fig = new THREE.Group(); this.rig.add(fig);
    const skin = mat('tone' + look.tone, () => ({ color: TONES[look.tone], roughness: 0.6 }));
    const cloth = mat(`fit${look.pattern}${look.a}${look.b}`, () => ({ map: outfit(look.pattern, hex(look.a), hex(look.b)) }));
    const body = keep(geos, 'peg', () => new THREE.LatheGeometry([[0, 0], [0.4, 0], [0.45, 0.05], [0.46, 0.16], [0.42, 0.42], [0.33, 0.74], [0.25, 0.93], [0.17, 1]].map((p) => new THREE.Vector2(...p)), 40));
    fig.add(mesh(body, cloth), mesh(cyl(0.44, 0.42, 0.08), bare(), 0, 0.02, 0), mesh(keep(geos, 'collar', () => new THREE.TorusGeometry(0.2, 0.07, 10, 28).rotateX(Math.PI / 2)), painted(look.b), 0, 0.96, 0));
    this.head = new THREE.Group(); this.head.position.y = 1.3; fig.add(this.head);
    this.head.add(mesh(ball(0.4, 32), skin));
    const f = new THREE.Mesh(keep(geos, 'face', () => new THREE.SphereGeometry(0.406, 24, 24, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.85, 1.75)), mat('face' + look.face, () => ({ map: face(look.face), transparent: true })));
    this.head.add(f);
    const hat = new THREE.Group(); hat.position.y = 0.13; HAT[look.hat]?.(hat); this.head.add(hat);
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group(); arm.position.set(s * 0.33, 0.78, 0);
      const rod = mesh(cyl(0.055, 0.055, 0.36, 10), painted(look.a), 0, -0.17, 0); arm.add(rod, mesh(ball(0.105, 16), skin, 0, -0.38, 0));
      fig.add(arm); return arm;
    });
  }
  play(name) { if (EMOTES.includes(name)) { this.emote = name; this.emoteT = 0; } }
  /** pose: {x,y,z,yaw,speed,air} */
  update(dt, p) {
    this.root.position.set(p.x, p.y, p.z);
    this.rig.rotation.y = p.yaw;
    const run = Math.min(1, p.speed / 6);
    if (this.airy > 0.15 && !p.air) this.squash = Math.min(0.28, this.airy * 0.4);
    this.airy = p.air ? this.airy + dt : 0;
    this.squash *= Math.exp(-9 * dt);
    this.phase += dt * (4 + p.speed * 1.55);
    const f = this.fig, swing = Math.sin(this.phase), up = p.air ? 1 : 0;
    this.lean += ((p.air ? 0.05 : run * 0.17) - this.lean) * Math.min(1, dt * 10);
    f.rotation.set(this.lean, 0, p.air ? 0 : swing * 0.17 * run);
    f.position.y = p.air ? 0 : Math.abs(swing) * 0.1 * run;
    f.scale.set(1 + this.squash * 0.6, 1 - this.squash + up * 0.05 + (run < 0.1 && !up ? Math.sin(this.phase * 0.5) * 0.008 : 0), 1 + this.squash * 0.6);
    const [L, R] = this.arms;
    L.rotation.set(swing * run * 0.9, 0, -0.45 - up * 1.7); R.rotation.set(-swing * run * 0.9, 0, 0.45 + up * 1.7);
    this.head.rotation.set(0, 0, -f.rotation.z * 0.7);
    if (this.emote) {
      const t = (this.emoteT += dt);
      if (run > 0.2 || t > 2.4) this.emote = null;
      else if (this.emote === 'Wave') { R.rotation.z = 2.5 + Math.sin(t * 12) * 0.35; this.head.rotation.z = 0.14; }
      else if (this.emote === 'Spin') { f.rotation.y = t * 10.5; L.rotation.z = -1.5; R.rotation.z = 1.5; }
      else if (this.emote === 'Bow') { f.rotation.x = Math.sin(Math.min(1, t / 2) * Math.PI) * 0.85; }
      else { f.rotation.z = Math.sin(t * 9) * 0.3; f.position.y = Math.abs(Math.sin(t * 9)) * 0.22; L.rotation.z = -1.3 - Math.sin(t * 9); R.rotation.z = 1.3 - Math.sin(t * 9); }
    }
  }
  remove() { dispose(this.root); }
}
