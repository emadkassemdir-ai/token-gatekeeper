/** Where each game happens: sky islands, city streets or the inside of a volcano. */
import * as THREE from 'three';
import { mesh, cyl, mat, partModel, lavaMat, dispose } from './models.js';
import { prop, bake } from './assets.js';
import * as tex from './textures.js';
import { rng } from '../sim/rng.js';

export const THEMES = {
  sky:    { top: '#1f8df0', low: '#c4ecff', sun: '#fff3d6', power: 2.3, sky: '#ffffff', ground: '#9fd6b0', fill: 1.75, cloud: '#ffffff' },
  sunset: { top: '#6a4fd0', low: '#ffb27a', sun: '#ffcf9a', power: 2.3, sky: '#ffe3d6', ground: '#c98aa6', fill: 1.6, cloud: '#ffd9cf' },
  night:  { top: '#0f1746', low: '#4656b8', sun: '#b9c8ff', power: 1.7, sky: '#a9b8ff', ground: '#3d4690', fill: 1.75, cloud: '#5866bd' },
  city:   { top: '#2f9bf5', low: '#d6f1ff', sun: '#fff1d0', power: 2.3, sky: '#ffffff', ground: '#b7bfd4', fill: 1.7, cloud: '#ffffff' },
  lava:   { top: '#3a1433', low: '#ff7a3a', sun: '#ffd9ae', power: 1.9, sky: '#ffc9a0', ground: '#ff6a2a', fill: 1.75, cloud: '#5a2740' }
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function buildScenery(scene, theme, { floor = false, towns = 9 } = {}) {
  const T = THEMES[theme], g = new THREE.Group(), r = rng(21), animate = []; scene.add(g);
  scene.background = new THREE.Color(T.low); scene.fog = new THREE.Fog(T.low, 70, 230);
  g.add(new THREE.HemisphereLight(T.sky, T.ground, T.fill));
  const sun = new THREE.DirectionalLight(T.sun, T.power); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 }); g.add(sun, sun.target);

  const geo = new THREE.SphereGeometry(330, 24, 16), a = new THREE.Color(T.top), b = new THREE.Color(T.low), c = new THREE.Color(), col = [];
  for (let i = 0; i < geo.attributes.position.count; i++) { const y = geo.attributes.position.getY(i) / 330; c.copy(b).lerp(a, Math.min(1, Math.max(0, y * 1.7))); col.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -1; g.add(dome);
  const put = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const many = (geom, material, n, fn, shadow) => { const m = new THREE.InstancedMesh(geom, material, n); for (let i = 0; i < n; i++) { const [x, y, z, sx, sy, sz, ry] = fn(i); m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(UP, ry), W.set(sx, sy, sz))); } m.castShadow = !!shadow; m.receiveShadow = !!shadow; m.frustumCulled = false; g.add(m); return m; };
  const puff = mat('cloud' + theme, () => ({ color: T.cloud, roughness: 1, emissive: T.cloud, emissiveIntensity: theme === 'night' ? 0.02 : 0.1 })), cloud = bake('cloud'); cloud.userData.shared = true;

  if (theme !== 'lava') {
    const high = many(cloud, puff, 34, () => { const t = r() * 6.28, d = r.range(95, 190), s = r.range(9, 24); return [Math.sin(t) * d, r.range(12, 85), Math.cos(t) * d, s * 1.7, s * 0.7, s, r() * 6]; }); animate.push((t) => { high.rotation.y = t * 0.004; });
  }
  if (theme === 'night') { const s = new THREE.BufferGeometry(), p = []; for (let i = 0; i < 420; i++) { const t = r() * 6.28, y = r.range(0.12, 0.98), k = Math.sqrt(1 - y * y); p.push(Math.sin(t) * k * 300, y * 300, Math.cos(t) * k * 300); } s.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.add(new THREE.Points(s, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false }))); }

  if (theme === 'city') city(g, put, r);
  else if (theme !== 'lava') {
    if (floor) {
      const lawn = new THREE.Mesh(new THREE.CircleGeometry(78, 64), new THREE.MeshStandardMaterial({ map: tex.grass(), roughness: 1 })); lawn.rotation.x = -Math.PI / 2; lawn.position.y = -0.02; lawn.receiveShadow = true; g.add(lawn);
      const edge = mesh(cyl(1, 0.55, 1, 40), mat('rock', () => ({})), 0, -15.1, 0); edge.scale.set(78, 30, 78); g.add(edge);
      for (let i = 0; i < 26; i++) { const t = r() * 6.28, d = r.range(52, 72); put(prop('bush', r.range(12, 22)), Math.sin(t) * d, 0, Math.cos(t) * d, r() * 6); }
    } else many(cloud, puff, 110, () => { const t = r() * 6.28, d = Math.sqrt(r()) * 170, s = r.range(14, 30); return [Math.sin(t) * d, -21 + r() * 5, Math.cos(t) * d, s * 1.6, s * 0.6, s * 1.3, r() * 6]; });
    // Little towns drifting by in the distance.
    for (let i = 0; i < towns; i++) {
      const t = i / 9 * 6.28 + 0.3, d = 92 + (i % 3) * 16, s = 20 + (i % 4) * 5, isle = new THREE.Group(), land = partModel({ k: 'island', p: [0, 0, 0], s: [s, 2, s], c: 3 }); isle.add(land);
      for (let k = 0; k < 3; k++) { const o = prop(`building_${'ABCDEFGH'[(i * 3 + k) % 8]}`, 2.9); o.position.set([-5, 4, 0][k] * s / 24, 1, [-3, -2, 5][k] * s / 24); o.rotation.y = k * 1.57; isle.add(o); }
      for (let k = 0; k < 4; k++) { const o = prop('bush', 9); o.position.set(Math.sin(k * 1.9) * s * 0.38, 1, Math.cos(k * 1.9) * s * 0.38); isle.add(o); }
      isle.traverse((o) => { o.castShadow = false; }); const y = r.range(-14, 22); put(isle, Math.sin(t) * d, y, Math.cos(t) * d, r() * 6); animate.push((n) => { isle.position.y = y + Math.sin(n * 0.4 + i) * 0.8; });
    }
  }
  let lava = null;
  if (theme === 'lava') {
    const wall = new THREE.CylinderGeometry(27, 23, 260, 26, 60, true), p = wall.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (Math.sin(p.getY(i) * 0.9 + i * 1.7) + Math.sin(i * 2.9)) * 0.045; if (i % 27 && i % 27 !== 26) { p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
    const rock = new THREE.Mesh(wall.toNonIndexed(), new THREE.MeshStandardMaterial({ color: '#7a4560', side: THREE.BackSide, flatShading: true, roughness: 1 })); rock.geometry.computeVertexNormals(); rock.position.y = 116; rock.receiveShadow = true; g.add(rock); wall.dispose();
    lava = new THREE.Group(); g.add(lava); const map = tex.lava().clone(); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(4, 4); map.needsUpdate = true;
    const top = new THREE.Mesh(new THREE.CircleGeometry(27, 48), new THREE.MeshBasicMaterial({ map, fog: false })); top.rotation.x = -Math.PI / 2; lava.add(top);
    const glow = new THREE.PointLight('#ff6a1a', 110, 34, 1.6); glow.position.y = 3; lava.add(glow);
    const blob = many(cyl(1, 1.2, 0.5, 9), mat('crust', () => ({ color: '#5a2a35', flatShading: true })), 16, () => { const t = r() * 6.28, d = r.range(10, 23), s = r.range(0.6, 2); return [Math.sin(t) * d, 0, Math.cos(t) * d, s, 0.6, s, r() * 6]; }); g.remove(blob); lava.add(blob);
    const bubbles = Array.from({ length: 10 }, () => { const o = mesh(new THREE.SphereGeometry(0.6, 12, 10), lavaMat()); o.castShadow = false; lava.add(o); return [o, r() * 6.28, r.range(3, 21), r() * 3]; });
    animate.push((t) => { map.offset.set(t * 0.012, Math.sin(t * 0.2) * 0.05); blob.rotation.y = t * 0.02; for (const [o, an, d, ph] of bubbles) { const k = ((t * 0.7 + ph) % 3) / 3; o.position.set(Math.sin(an + Math.floor((t * 0.7 + ph) / 3) * 2.1) * d, k * 0.3 - 0.2, Math.cos(an + Math.floor((t * 0.7 + ph) / 3) * 2.1) * d); o.scale.setScalar(k < 0.9 ? k * 1.2 : 0.01); } });
  }
  return { group: g, lava, sun, update(t, focus) { dome.position.set(focus.x, 0, focus.z); for (const f of animate) f(t); sun.target.position.copy(focus); sun.position.set(focus.x + 16, focus.y + 42, focus.z + 20); }, remove() { dispose(g); } };
}

/** A paved square ringed by a road, then two rows of shops and flats. */
function city(g, put, r) {
  const S = 7, U = 14; // one tile is 14 metres
  const slab = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), new THREE.MeshStandardMaterial({ color: '#8f9ab3', roughness: 1 })); slab.rotation.x = -Math.PI / 2; slab.position.y = -0.75; g.add(slab);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(U * 3.6, U * 3.6), new THREE.MeshStandardMaterial({ map: tex.paving(), roughness: 1 })); plaza.rotation.x = -Math.PI / 2; plaza.position.y = -0.01; plaza.receiveShadow = true; g.add(plaza);
  const R = 2.3; // road ring, in tiles
  for (let side = 0; side < 4; side++) {
    const t = side * Math.PI / 2, at = (along, out) => [Math.sin(t) * out * U + Math.cos(t) * along * U, Math.cos(t) * out * U - Math.sin(t) * along * U];
    for (let i = -4; i <= 4; i++) { const [x, z] = at(i, R); if (Math.abs(i) <= 1) put(prop(i ? 'road_straight' : 'road_straight_crossing', S), x, -0.72, z, t + Math.PI / 2); else if (Math.abs(i) > 2.4 && side % 2 === 0) put(prop('road_straight', S), x, -0.72, z, t + Math.PI / 2); }
    put(prop('road_junction', S), ...((p) => [p[0], -0.72, p[1]])(at(R, R)), t);
    for (let row = 0; row < 2; row++) for (let i = -4; i <= 4; i++) { if (row === 0 && Math.abs(i) > 3) continue; const [x, z] = at(i + row * 0.3, R + 1 + row * 1.05), o = put(prop(`building_${'ABCDEFGH'[Math.floor(r() * 8)]}`, S * (1 + row * 0.35)), x, -0.72, z, t + Math.PI); if (row) o.traverse((m) => { m.castShadow = false; }); }
    for (const [n, al, out, ry, k] of [['streetlight', -1.45, 1.7, 0, 6.5], ['streetlight', 1.45, 1.7, 0, 6.5], ['trafficlight_A', 1.72, 1.72, 0.8, 6], ['bench', -0.5, 1.68, 0, 7], ['firehydrant', 0.7, 1.7, 0, 6], ['bush', 1, 1.68, 0, 7], ['bush', -1, 1.68, 0, 7]]) { const [x, z] = at(al, out); put(prop(n, k), x, 0, z, t + ry + Math.PI); }
    const [cx, cz] = at([-0.7, 0.9, -1.2, 0.4][side], R + 0.13); put(prop(['car_taxi', 'car_sedan', 'car_police', 'car_hatchback'][side], 6.2), cx, 0.4, cz, t + Math.PI / 2);
  }
}
