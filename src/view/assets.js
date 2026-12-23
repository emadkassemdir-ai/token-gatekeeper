/** Loads the model packs (KayKit and Kenney, all CC0: see public/models/CREDITS.txt) and hands out copies. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE } from '../sim/parts.js';

export const HEROES = {
  knight: { name: 'Knight', cost: 0 }, rogue: { name: 'Scout', cost: 0 }, mage: { name: 'Wizard', cost: 60 },
  barbarian: { name: 'Bear', cost: 120 }, ranger: { name: 'Ranger', cost: 180 }, bones: { name: 'Bones', cost: 240 },
  hexbones: { name: 'Hex', cost: 320 }, hoodbones: { name: 'Shade', cost: 400 }, warbones: { name: 'Warlord', cost: 600 }
};
const props = {}, heroes = {}, clips = {};

const share = (root) => root.traverse((o) => {
  if (!o.isMesh) return;
  o.castShadow = o.receiveShadow = true; o.geometry.userData.shared = true; o.material.userData.shared = true;
  o.material.metalness = 0; o.material.roughness = 0.75; if (o.isSkinnedMesh) o.frustumCulled = false;
});

export async function loadAssets(progress) {
  const loader = new GLTFLoader(), names = ['props', 'anims', ...Object.keys(HEROES)]; let done = 0;
  await Promise.all(names.map(async (n) => {
    const g = await loader.loadAsync(`./models/${n}.glb`); share(g.scene);
    if (n === 'props') g.scene.traverse((o) => { if (o.name.startsWith('P_')) props[o.name.slice(2)] = o; });
    else if (n === 'anims') for (const c of g.animations) clips[c.name] = c;
    else heroes[n] = g.scene;
    progress?.(++done / names.length);
  }));
}
export const clip = (name) => clips[name];
export const hero = (id) => clone(heroes[id] || heroes.knight);
export function prop(name, s = 1) { const o = props[name].clone(); o.scale.multiplyScalar(s); return o; }

/* ---- resizable, recolourable pieces ---- */
const pixels = new Map();
function reader(map) {
  if (!pixels.has(map)) {
    const { image } = map, cv = document.createElement('canvas'); cv.width = image.width; cv.height = image.height;
    const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height).data, w = cv.width, h = cv.height;
    pixels.set(map, (u, v, out) => { const x = Math.min(w - 1, Math.floor((u - Math.floor(u)) * w)), y = Math.min(h - 1, Math.floor((v - Math.floor(v)) * h)), i = (y * w + x) * 4; return out.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); });
  }
  return pixels.get(map);
}
/** Drop the little pebbles on a platform's face: they smear when it is resized. */
function smooth(g) {
  const p = g.attributes.position, keep = [];
  for (let i = 0; i < p.count; i += 3) if (![0, 1, 2].every((k) => Math.abs(p.getX(i + k)) < 0.55 && Math.abs(p.getZ(i + k)) < 0.55)) keep.push(i, i + 1, i + 2);
  for (const [n, a] of Object.entries(g.attributes)) g.setAttribute(n, new THREE.Float32BufferAttribute(keep.flatMap((i) => [a.getX(i), a.getY(i), a.getZ(i)]), 3));
}
const baked = new Map();
/** One merged geometry per prop, texture colours moved onto the vertices, centred on its middle. */
export function bake(name) {
  if (baked.has(name)) return baked.get(name);
  const root = props[name], list = [], c = new THREE.Color(); root.updateWorldMatrix(true, true); const inv = root.matrixWorld.clone().invert();
  root.traverse((o) => {
    if (!o.isMesh) return; let g = o.geometry.clone(); if (g.index) g = g.toNonIndexed(); g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const n = g.attributes.position.count, col = new Float32Array(n * 3), uv = g.attributes.uv, read = o.material.map && uv ? reader(o.material.map) : null;
    for (let i = 0; i < n; i++) { if (read) read(uv.getX(i), uv.getY(i), c); else c.copy(o.material.color); c.toArray(col, i * 3); }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => g.attributes.position.getComponent(Math.floor(i / 3), i % 3)), 3)); out.setAttribute('color', new THREE.BufferAttribute(col, 3)); out.computeVertexNormals(); list.push(out);
  });
  const g = mergeGeometries(list); if (name === 'platform') smooth(g); g.computeBoundingBox(); const m = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-m.x, -m.y, -m.z); g.computeBoundingBox(); baked.set(name, g); return g;
}
export const vertexPaint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }); vertexPaint.userData.shared = true;

const made = new Map(), hsl = {};
/**
 * A prop at exactly this size. 'slice' stretches only the middle so bevels keep
 * their shape; 'scale' stretches everything. paint(colour, hsl) may recolour it.
 */
export function sized(name, [w, h, d], { mode = 'slice', key = '', paint } = {}) {
  const id = `${name}|${w}|${h}|${d}|${mode}|${key}`;
  if (!made.has(id)) {
    const src = bake(name), g = src.clone(), p = g.attributes.position, s = src.boundingBox.getSize(new THREE.Vector3()), want = [w, h, d], have = s.toArray();
    for (let i = 0; i < p.count; i++) for (let a = 0; a < 3; a++) { const x = p.getComponent(i, a); p.setComponent(i, a, mode === 'scale' ? x * want[a] / have[a] : Math.abs(x) < have[a] * 0.12 ? x : x + Math.sign(x) * (want[a] - have[a]) / 2); }
    if (paint) { const a = g.attributes.color, c = new THREE.Color(); for (let i = 0; i < a.count; i++) { c.fromBufferAttribute(a, i); c.getHSL(hsl, THREE.SRGBColorSpace); paint(c, hsl); a.setXYZ(i, c.r, c.g, c.b); } }
    g.computeVertexNormals(); g.computeBoundingSphere(); g.userData.shared = true; made.set(id, g);
  }
  const m = new THREE.Mesh(made.get(id), vertexPaint); m.castShadow = m.receiveShadow = true; return m;
}
const white = new THREE.Color('#ffffff'), tint = new THREE.Color();
/** Yellow parts take the palette colour, dark parts become a pale version of it. */
export const inColour = (i) => ({ key: `c${i}`, paint(c, { s, l }) { tint.set(PALETTE[i][1]); if (s > 0.35) c.copy(tint).multiplyScalar(0.72 + Math.min(0.36, l * 0.5)); else c.copy(tint).lerp(white, 0.62); } });
