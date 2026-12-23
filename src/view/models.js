/** Turns a level part into something to stand on. Shapes match the collision sizes in sim/. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALETTE } from '../sim/parts.js';
import { prop, sized, inColour } from './assets.js';
import * as tex from './textures.js';

const geos = new Map(), mats = new Map();
const keep = (map, key, fn) => { if (!map.has(key)) { const v = fn(); v.userData.shared = true; map.set(key, v); } return map.get(key); };
const rbox = (w, h, d, r = 0.12) => { r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); return keep(geos, `b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r)); };
const cyl = (a, b, h, n = 28) => keep(geos, `c${a},${b},${h},${n}`, () => new THREE.CylinderGeometry(a, b, h, n));
const ball = (r, n = 20) => keep(geos, `s${r},${n}`, () => new THREE.SphereGeometry(r, n, n));
const mat = (key, opts) => keep(mats, key, () => new THREE.MeshStandardMaterial({ roughness: 0.65, ...opts() }));
export const hex = (i) => PALETTE[i][1];
export const painted = (i) => mat('p' + i, () => ({ color: hex(i) }));
const steel = () => mat('steel', () => ({ color: '#8a97b8', roughness: 0.4 }));
const lavaMat = () => mat('lava', () => ({ map: tex.lava(), emissive: '#ff4a10', emissiveIntensity: 0.55, roughness: 0.4 }));

function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
const DIRT = new THREE.Color('#a5673f'), TURF = new THREE.Color('#5fd163');
const turf = { key: 'turf', paint(c, { h }) { c.copy(h > 0.6 ? DIRT : TURF); } };
export const coinModel = (s = 1) => prop('coin', s);

const BUILD = {
  block(g, s, c) { g.add(sized('platform', s, inColour(c))); },
  island(g, [w, h, d]) {
    g.add(sized('island', [w, h, d], { mode: 'scale', ...turf }));
    const rock = mesh(keep(geos, 'rock', () => { const r = new THREE.CylinderGeometry(0.47, 0.12, 1, 9, 3), p = r.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0.4) { const k = 1 + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 3 + y * 5) * 0.16; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } const f = r.toNonIndexed(); f.computeVertexNormals(); return f; }), mat('rock', () => ({ color: '#8d5838', flatShading: true })), 0, -h / 2 - w * 0.24, 0);
    rock.scale.set(w, w * 0.5, d); g.add(rock);
    for (const [a, n] of [[0.7, 'grass'], [2.5, 'tuft'], [4.1, 'grass'], [5.4, 'tuft']]) { const t = prop(n, 1.1); t.position.set(Math.sin(a) * w * 0.41, h / 2 - 0.02, Math.cos(a) * d * 0.41); t.rotation.y = a; g.add(t); }
  },
  deck(g, s) { g.add(sized('deck', s, { mode: 'scale' })); },
  beam(g, [w, h, d], c) { const b = sized('beam', [d, h, w], inColour(c)); b.rotation.y = Math.PI / 2; g.add(b); },
  barrel(g, s, c) { g.add(sized([0, 1, 6, 7].includes(c) ? 'barrel_red' : [2, 8].includes(c) ? 'barrel_yellow' : 'barrel_blue', s, { mode: 'scale' })); },
  ramp(g, [w, h, d], c) { g.add(sized('platform', [w, h, d], inColour(c))); },
  bouncer(g, [w, h, d], c) {
    g.add(sized('platform', [w, h * 0.7, d], inColour(9))); g.children[0].position.y = -h * 0.15;
    const r = Math.min(w, d) * 0.38; g.add(mesh(cyl(r, r, h * 0.36), painted(c), 0, h * 0.3, 0), mesh(cyl(r * 0.62, r * 0.62, 0.04), painted(8), 0, h * 0.49, 0), mesh(cyl(r * 0.32, r * 0.32, 0.05), painted(c), 0, h * 0.5, 0));
  },
  faller(g, s) { g.add(sized('falling', s)); },
  lava(g, [w, h, d]) { const m = mesh(rbox(w, h, d, 0.1), lavaMat()); m.castShadow = false; g.add(m); },
  spinner(g, [w, h, d]) {
    const arm = mesh(rbox(w * 0.8, h * 0.8, d, 0.1), mat('hazard', () => ({ map: tex.hazard() }))); g.add(arm);
    for (const s of [-1, 1]) g.add(mesh(ball(1), painted(0), 0, 0, s * (d / 2 - 0.3))), g.children.at(-1).scale.setScalar(w * 0.72);
    const hub = prop('barrel_red', 1.1); g.add(hub);
  },
  flag(g) { const f = prop('flag', 2.5); f.position.y = -1.5; f.name = 'flag'; f.userData.k = f.scale.x; g.add(f); },
  coin(g) { g.add(coinModel()); },
  start(g) { g.add(mesh(cyl(1, 1.05, 0.1), painted(8)), mesh(cyl(0.72, 0.72, 0.12), painted(3))); },
  finish(g) {
    for (const x of [-1.9, 1.9]) g.add(mesh(rbox(0.36, 3.6, 0.36, 0.08), painted(5), x, 0, 0), mesh(ball(0.32), painted(2), x, 1.95, 0));
    g.add(mesh(rbox(3.6, 0.9, 0.2, 0.04), mat('checker', () => ({ map: tex.checker() })), 0, 1.35, 0));
    const c = coinModel(1.3); c.name = 'swing'; c.position.y = 0.1; g.add(c);
  }
};

export function partModel(part) {
  const g = new THREE.Group(); BUILD[part.k](g, part.s, part.c);
  g.position.set(...part.p); g.rotation.set((part.x || 0) * Math.PI / 180, (part.y || 0) * Math.PI / 180, 0, 'YXZ'); g.userData.part = part; return g;
}
export { mesh, rbox, cyl, ball, mat, steel, lavaMat };

/** Free what belongs to this object alone; shared geometry and paint stay cached. */
export function dispose(root) {
  root.traverse((o) => {
    if (o.isSkinnedMesh) o.skeleton.dispose();
    if (o.geometry && !o.geometry.userData.shared && !o.isSprite) o.geometry.dispose();
    for (const m of [o.material].flat()) if (m && !m.userData.shared) { if (o.userData.own) m.map?.dispose(); m.dispose(); }
    if (o.isInstancedMesh) o.dispose();
  });
  root.removeFromParent();
}
