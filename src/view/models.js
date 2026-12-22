/** Turns a level part into a toy. Shapes match the collision sizes in sim/. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../sim/parts.js';
import * as tex from './textures.js';

const geos = new Map(), mats = new Map();
const keep = (map, key, fn) => { if (!map.has(key)) { const v = fn(); v.userData.shared = true; map.set(key, v); } return map.get(key); };
const rbox = (w, h, d, r = 0.12) => { r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); return keep(geos, `b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)); };
const cyl = (a, b, h, n = 32) => keep(geos, `c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const ball = (r, n = 24) => keep(geos, `s${r},${n}`, () => new THREE.SphereGeometry(r, n, n));
const mat = (key, opts) => keep(mats, key, () => new THREE.MeshStandardMaterial({ roughness: 0.55, ...opts() }));
export const hex = (i) => PALETTE[i][1];
export const painted = (i) => mat('p' + i, () => ({ color: hex(i), map: tex.paint() }));
const bare = () => mat('wood', () => ({ map: tex.wood(), roughness: 0.7 }));
const brass = () => mat('brass', () => ({ color: '#f2b632', roughness: 0.28, metalness: 0.55 }));

function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
}

export function buttonModel(c = 2, r = 0.42) {
  const g = new THREE.Group(), body = keep(geos, 'btn' + r, () => {
    const s = new THREE.Shape(); s.absarc(0, 0, r, 0, Math.PI * 2);
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const h = new THREE.Path(); h.absarc(x * r * 0.26, y * r * 0.26, r * 0.14, 0, Math.PI * 2, true); s.holes.push(h); }
    const e = new THREE.ExtrudeGeometry(s, { depth: r * 0.2, bevelSize: r * 0.08, bevelThickness: r * 0.08, bevelSegments: 2, curveSegments: 20 }); e.center(); return e;
  });
  g.add(mesh(body, painted(c)));
  const rim = keep(geos, 'rim' + r, () => new THREE.TorusGeometry(r * 0.84, r * 0.12, 10, 32));
  g.add(mesh(rim, painted(c)));
  return g;
}

const BUILD = {
  block(g, [w, h, d], c) {
    g.add(mesh(rbox(w, h, d), painted(c)));
    if (w > 2 && h > 0.5 && d > 2) g.add(mesh(rbox(w * 0.72, 0.06, d * 0.72, 0.03), painted(c === 8 ? 2 : 8), 0, h / 2, 0));
  },
  book(g, [w, h, d], c) {
    const t = Math.min(0.14, h * 0.2);
    g.add(mesh(rbox(w, t, d, 0.05), painted(c), 0, h / 2 - t / 2, 0), mesh(rbox(w, t, d, 0.05), painted(c), 0, -h / 2 + t / 2, 0));
    g.add(mesh(rbox(w - 0.3, h - t * 2, d - 0.3, 0.02), mat('pages', () => ({ map: tex.pages(), roughness: 0.9 })), 0.06, 0, 0));
    g.add(mesh(rbox(0.16, h, d, 0.07), painted(c), -w / 2 + 0.08, 0, 0));
    g.add(mesh(rbox(w * 0.5, 0.03, d * 0.42, 0.01), painted(c === 8 ? 0 : 8), 0.1, h / 2, 0));
    if (h > 0.5) g.add(mesh(rbox(0.05, h * 0.1, d * 0.7, 0.02), brass(), -w / 2, 0, 0));
  },
  pencil(g, [w, h, d], c) {
    const r = w / 2, lie = (o) => { o.rotation.x = Math.PI / 2; o.scale.z *= h / w; return o; }, tip = Math.min(1.1, d * 0.2);
    g.add(lie(mesh(cyl(r * 1.1, r * 1.1, d - tip - 0.9, 6), painted(c), 0, 0, -tip / 2 + 0.45)));
    g.add(lie(mesh(cyl(r * 0.24, r * 1.08, tip, 12), bare(), 0, 0, d / 2 - tip / 2)));
    g.add(lie(mesh(cyl(0.02, r * 0.3, tip * 0.32, 12), mat('lead' + c, () => ({ color: hex(c) })), 0, 0, d / 2 + tip * 0.1)));
    g.add(lie(mesh(cyl(r * 1.08, r * 1.08, 0.4, 20), mat('tin', () => ({ color: '#cfd4d6', metalness: 0.7, roughness: 0.3 })), 0, 0, -d / 2 + 0.7)));
    g.add(lie(mesh(cyl(r, r, 0.5, 20), painted(7), 0, 0, -d / 2 + 0.25)));
  },
  spool(g, [w, h], c) {
    const r = w / 2, e = Math.min(0.28, h * 0.2);
    g.add(mesh(cyl(r, r * 0.94, e), bare(), 0, h / 2 - e / 2, 0), mesh(cyl(r * 0.94, r, e), bare(), 0, -h / 2 + e / 2, 0));
    g.add(mesh(cyl(r * 0.84, r * 0.84, h - e * 2), mat('thread' + c, () => { const t = tex.thread().clone(); t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1.6); t.needsUpdate = true; return { color: hex(c), map: t, roughness: 0.95 }; })));
    g.add(mesh(cyl(r * 0.26, r * 0.26, 0.04), mat('hole', () => ({ color: '#6b4124' })), 0, h / 2, 0));
  },
  ramp(g, [w, h, d], c) {
    g.add(mesh(rbox(w, h, d), painted(c)));
    for (let z = -d / 2 + 0.6; z < d / 2 - 0.3; z += 0.9) g.add(mesh(rbox(w * 0.84, 0.06, 0.16, 0.02), painted(8), 0, h / 2, z));
  },
  cushion(g, [w, h, d], c) {
    g.add(mesh(rbox(w, h * 0.94, d, Math.min(0.45, h * 0.44)), mat('soft' + c, () => ({ color: hex(c), roughness: 1 }))));
    g.add(mesh(rbox(w * 1.03, 0.1, d * 1.03, 0.05), painted(2)));
    const b = buttonModel(8, Math.min(w, d) * 0.14); b.rotation.x = Math.PI / 2; b.position.y = h * 0.47; g.add(b);
  },
  cracker(g, [w, h, d]) { g.add(mesh(rbox(w, h, d, 0.1), mat('cracker', () => ({ map: tex.cracker(), roughness: 0.95 })))); },
  jam(g, [w, h, d]) {
    const m = mat('jam', () => ({ color: '#c3123b', roughness: 0.08, metalness: 0.05, emissive: '#6b0018', emissiveIntensity: 0.5 }));
    g.add(mesh(rbox(w, h, d, 0.14), m));
    for (let i = 0; i < Math.min(9, w * d / 3); i++) { const b = mesh(ball(1, 14), m, Math.sin(i * 2.4) * w * 0.36, h * 0.4, Math.cos(i * 3.7) * d * 0.36), s = 0.2 + (i % 3) * 0.09; b.scale.set(s, s * 0.6, s); g.add(b); }
  },
  spoon(g, [w, h, d]) {
    const stick = mesh(cyl(h * 0.42, h * 0.42, d - 1), bare()); stick.rotation.x = Math.PI / 2; g.add(stick);
    for (const s of [-1, 1]) { const b = mesh(ball(1), bare(), 0, 0, s * (d / 2 - 0.55)); b.scale.set(w * 0.95, h * 0.55, 0.85); g.add(b); }
    g.add(mesh(cyl(0.5, 0.6, h * 1.3), painted(0))); g.add(mesh(ball(0.3), painted(2), 0, h * 0.7, 0));
  },
  flag(g, s, c) {
    g.add(mesh(cyl(0.09, 0.09, 3), bare()), mesh(cyl(0.5, 0.6, 0.24), painted(8), 0, -1.38, 0), mesh(ball(0.17), brass(), 0, 1.55, 0));
    const cloth = mesh(keep(geos, 'cloth', () => { const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(1.5, 0.45); p.lineTo(0, 0.95); const e = new THREE.ExtrudeGeometry(p, { depth: 0.06, bevelEnabled: false }); return e; }), painted(c), 0.06, 0.4, -0.03);
    cloth.name = 'cloth'; g.add(cloth);
  },
  button(g, s, c) { g.add(buttonModel(c)); },
  start(g) { g.add(mesh(cyl(0.95, 1.05, 0.12), painted(8)), mesh(cyl(0.6, 0.6, 0.14), painted(3))); },
  bell(g) {
    for (const x of [-0.95, 0.95]) g.add(mesh(rbox(0.22, 2.6, 0.22, 0.08), painted(4), x, 0, 0));
    g.add(mesh(rbox(2.3, 0.26, 0.4, 0.1), painted(4), 0, 1.3, 0));
    const swing = new THREE.Group(); swing.name = 'swing'; swing.position.y = 1.15;
    const shape = keep(geos, 'bell', () => new THREE.LatheGeometry([[0.02, 0], [0.24, -0.02], [0.36, -0.2], [0.42, -0.6], [0.52, -0.84], [0.68, -0.98], [0.62, -1.02], [0, -0.9]].map(([x, y]) => new THREE.Vector2(x, y)), 32));
    swing.add(mesh(shape, brass()), mesh(ball(0.15), painted(9), 0, -1.06, 0)); g.add(swing);
  }
};

export function partModel(part) {
  const g = new THREE.Group();
  BUILD[part.k](g, part.s, part.c);
  g.position.set(...part.p);
  g.rotation.set((part.x || 0) * Math.PI / 180, (part.y || 0) * Math.PI / 180, 0, 'YXZ');
  g.userData.part = part;
  return g;
}
export { mesh, rbox, cyl, ball, mat, bare, brass, keep, geos };

/** Free what belongs to this object alone; shared toy geometry and paint stay cached. */
export function dispose(root) {
  root.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared && !o.isSprite) o.geometry.dispose();
    for (const m of [o.material].flat()) if (m && !m.userData.shared) { if (o.userData.own) m.map?.dispose(); m.dispose(); }
    if (o.isInstancedMesh) o.dispose();
  });
  root.removeFromParent();
}
