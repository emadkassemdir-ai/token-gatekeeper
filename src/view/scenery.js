/** The rooms around each game. Everything is giant because you are three inches tall. */
import * as THREE from 'three';
import { mesh, rbox, cyl, ball, mat, bare, painted, partModel } from './models.js';
import * as tex from './textures.js';
import { rng } from '../sim/rng.js';

export const THEMES = {
  room:    { bg: '#8cc7cf', sky: '#fff3da', ground: '#c98d55', sun: '#ffe2ad', power: 2.7, fill: 1.35, floorY: -10 },
  kitchen: { bg: '#f8d678', sky: '#fff7e2', ground: '#e3a07c', sun: '#fff0cf', power: 2.6, fill: 1.4, floorY: -10 },
  attic:   { bg: '#2c3566', sky: '#93a5ec', ground: '#4a3a5e', sun: '#c4d0ff', power: 1.7, fill: 1.5, floorY: -10 },
  bath:    { bg: '#9fdcdc', sky: '#ffffff', ground: '#6fc3c9', sun: '#fff6e4', power: 2.3, fill: 1.6, floorY: -14 },
  mat:     { bg: '#f3b795', sky: '#fff5e6', ground: '#2b7a6c', sun: '#ffe6bd', power: 2.6, fill: 1.35, floorY: 0 },
  desk:    { bg: '#cf6a4c', sky: '#fff0dc', ground: '#8a4a2c', sun: '#ffdca6', power: 2.7, fill: 1.3, floorY: 0 }
};

export function buildScenery(scene, theme, { floor = false, clear = false } = {}) {
  const T = THEMES[theme], g = new THREE.Group(); scene.add(g);
  scene.background = new THREE.Color(T.bg); scene.fog = new THREE.Fog(T.bg, 55, 190);
  g.add(new THREE.HemisphereLight(T.sky, T.ground, T.fill * 1.12));
  const sun = new THREE.DirectionalLight(T.sun, T.power * 0.8);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
  g.add(sun, sun.target);

  const y = floor ? 0 : Math.min(T.floorY, -10), S = 280, animate = [];
  const plane = (map, w, h, opts = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9, ...opts })); m.receiveShadow = true; g.add(m); return m; };
  const ground = plane(theme === 'kitchen' ? tex.gingham() : theme === 'mat' ? tex.mat() : theme === 'bath' ? tex.tiles('#cdeeee', '#8fcfd0') : tex.boards(theme === 'attic' ? '#7c6a86' : theme === 'desk' ? '#a65e38' : '#c98d55'), S, S);
  ground.rotation.x = -Math.PI / 2; ground.position.y = y - 0.02;

  const papers = { room: ['#7fbcc6', '#8cc7cf'], attic: ['#29315e', '#303a6e'], mat: ['#efab86', '#f3b795'], desk: ['#c45f42', '#cf6a4c'] }[theme];
  if (theme !== 'bath') for (let i = 0; i < 4; i++) {
    const wall = plane(papers ? tex.wallpaper(...papers) : tex.tiles('#fbe39a', '#f0c65c'), S, 110, { fog: true });
    const a = i * Math.PI / 2; wall.position.set(Math.sin(a) * -S / 2, y + 55, Math.cos(a) * -S / 2); wall.rotation.y = a;
    const skirt = mesh(rbox(S, 9, 3, 0.4), painted(8)); skirt.position.set(Math.sin(a) * -(S / 2 - 1), y + 4.5, Math.cos(a) * -(S / 2 - 1)); skirt.rotation.y = a; skirt.castShadow = false; g.add(skirt);
  }
  const prop = (o, x, dy, z, ry = 0, s = 1) => { o.position.set(x, y + dy, z); o.rotation.y = ry; o.scale.setScalar(s); g.add(o); return o; };
  const toy = (k, s, c, x, dy, z, ry = 0) => prop(partModel({ k, p: [0, 0, 0], s, c }), x, dy, z, ry);

  if (theme === 'room' || theme === 'attic') {
    const rug = new THREE.Mesh(new THREE.CircleGeometry(34, 64), new THREE.MeshStandardMaterial({ map: tex.rug(), roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(6, y + 0.05, 22); rug.receiveShadow = true; g.add(rug);
    windowPane(prop, theme === 'attic');
    for (const [x, z, ry] of [[-52, 30, 1.2], [62, 58, -2.2]]) prop(bookcase(), x, 0, z, ry);
    const r = rng(5); for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = r.range(26, 60), s = r.range(4, 7); toy('block', [s, s, s], Math.floor(r() * 8), Math.sin(a) * d, s / 2, Math.cos(a) * d, r() * 3); }
    toy('spool', [9, 7, 9], 0, -26, 3.5, -14); toy('pencil', [2.4, 2.4, 30], 2, 24, 1.2, -18, 1.9);
  }
  if (theme === 'kitchen') {
    for (const [x, z, c, s] of [[-44, 40, 5, 1], [48, 8, 0, 1.2], [-30, -44, 4, 1.1]]) prop(mug(c), x, 0, z, x, s);
    prop(jar(), 40, 0, 50, 0, 1.2); prop(jar(), -58, 0, -4, 0, 1.4); prop(loaf(), 12, 0, -56, 0.5); prop(loaf(), -6, 0, 78, 2.7);
  }
  if (theme === 'attic') {
    const bulb = new THREE.MeshBasicMaterial({ color: '#ffdf8a', fog: false });
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, b = new THREE.Mesh(ball(0.6, 10), bulb); b.position.set(Math.sin(a) * 58, y + 34 + Math.abs(Math.sin(a * 5)) * 8, Math.cos(a) * 58); g.add(b); }
  }
  if (theme === 'mat' || theme === 'desk') {
    toy('pencil', [2.2, 2.2, 34], 0, -56, 1.1, 24, 0.5); toy('pencil', [2.2, 2.2, 30], 5, 52, 1.1, -40, 2.3);
    if (!clear) prop(mug(theme === 'desk' ? 4 : 5), -46, 0, -50, 2, 1.2); toy('spool', [12, 10, 12], 7, 56, 5, 22);
    toy('book', [34, 5, 24], 4, 20, 2.5, -74, 0.2); toy('book', [30, 4, 22], 2, 22, 7, -74, -0.1); toy('block', [9, 9, 9], 1, -66, 4.5, -8, 0.4);
  }
  let water = null;
  if (theme === 'bath') {
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(24, 20, 260, 64, 1, true), new THREE.MeshStandardMaterial({ map: tubTiles(), side: THREE.BackSide, roughness: 0.35 }));
    tub.position.y = y + 130; tub.receiveShadow = true; g.add(tub); ground.visible = false;
    const base = new THREE.Mesh(new THREE.CircleGeometry(20, 48), new THREE.MeshStandardMaterial({ color: '#e9f7f5' })); base.rotation.x = -Math.PI / 2; base.position.y = y; g.add(base);
    water = new THREE.Group(); g.add(water);
    const top = new THREE.Mesh(new THREE.CircleGeometry(24, 64), new THREE.MeshStandardMaterial({ color: '#2f9fc4', transparent: true, opacity: 0.8, roughness: 0.08, metalness: 0.1 })); top.rotation.x = -Math.PI / 2; water.add(top);
    const foam = new THREE.InstancedMesh(ball(1, 12), mat('foam', () => ({ color: '#ffffff', roughness: 0.3 })), 130), r = rng(9), M = new THREE.Matrix4();
    for (let i = 0; i < 130; i++) { const a = r() * 6.28, d = i < 80 ? r.range(19, 22) : r.range(0, 19), s = r.range(0.25, i < 80 ? 1.3 : 0.6); M.makeScale(s, s * 0.7, s).setPosition(Math.sin(a) * d, 0, Math.cos(a) * d); foam.setMatrixAt(i, M); }
    water.add(foam); const boat = toyBoat(); boat.position.set(1, 0, -2); water.add(boat);
    animate.push((t) => { boat.position.y = Math.sin(t * 1.6) * 0.15; boat.rotation.set(Math.sin(t * 1.3) * 0.08, t * 0.12, Math.sin(t * 1.7) * 0.1); foam.rotation.y = t * 0.03; });
  }
  return {
    group: g, water, sun,
    update(t, focus) {
      for (const f of animate) f(t);
      sun.target.position.copy(focus); sun.position.set(focus.x + 16, focus.y + 42, focus.z + 20);
    }
  };
}

function tubTiles() { const t = tex.tiles('#e4f6f4', '#a9dcdb').clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 38); t.needsUpdate = true; return t; }
function windowPane(prop, night) {
  const w = new THREE.Group(), glass = new THREE.Mesh(new THREE.PlaneGeometry(56, 60), new THREE.MeshBasicMaterial({ color: night ? '#5669b8' : '#eafaff', fog: false })); w.add(glass);
  if (night) { const moon = new THREE.Mesh(new THREE.CircleGeometry(8, 40), new THREE.MeshBasicMaterial({ color: '#fff6d4', fog: false })); moon.position.set(12, 12, 0.2); w.add(moon); }
  else for (const [x, y, s] of [[-12, 10, 6], [-5, 12, 8], [3, 10, 5], [12, -8, 5], [18, -7, 7]]) { const c = new THREE.Mesh(new THREE.CircleGeometry(s, 24), new THREE.MeshBasicMaterial({ color: '#fff', fog: false })); c.position.set(x, y, 0.2); w.add(c); }
  for (const [a, b, x, y] of [[62, 3, 0, 31], [66, 4, 0, -31], [3, 62, -29, 0], [3, 62, 29, 0], [2, 60, 0, 0], [58, 2, 0, 0]]) { const m = mesh(rbox(a, b, 2.4, 0.3), painted(8), x, y, 0.8); m.castShadow = false; w.add(m); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const c = mesh(cyl(2.4, 2.8, 72, 14), painted(night ? 6 : 0), s * (28 + i * 4), -1, 3); c.castShadow = false; w.add(c); }
  prop(w, 10, 52, 136, Math.PI);
}
function bookcase() {
  const g = new THREE.Group(), r = rng(12);
  g.add(mesh(rbox(46, 58, 1.4, 0.3), bare(), 0, 29, -6)); for (const x of [-23, 23]) g.add(mesh(rbox(2, 60, 14, 0.4), bare(), x, 30, 0));
  for (let s = 0; s < 4; s++) {
    g.add(mesh(rbox(46, 1.8, 14, 0.4), bare(), 0, 1 + s * 19.4, 0));
    if (s < 3) for (let x = -20; x < 18;) { const w = r.range(2, 4.6), h = r.range(11, 16); const b = mesh(rbox(w, h, 10, 0.3), painted(Math.floor(r() * 8)), x + w / 2, 2 + s * 19.4 + h / 2, 0); g.add(b); g.add(mesh(rbox(w * 0.7, 1, 10.1, 0.1), painted(8), x + w / 2, 2 + s * 19.4 + h * 0.75, 0)); x += w + 0.25; }
  }
  return g;
}
function mug(c) {
  const g = new THREE.Group(); g.add(mesh(cyl(9, 8.4, 20, 48), painted(c), 0, 10, 0), mesh(cyl(9.1, 9.05, 3, 48), painted(8), 0, 15, 0), mesh(cyl(8.2, 8.2, 0.3, 48), mat('tea', () => ({ color: '#7a4322', roughness: 0.2 })), 0, 20, 0));
  const ear = mesh(new THREE.TorusGeometry(5, 1.3, 16, 40), painted(c), 10, 10, 0); g.add(ear); return g;
}
function jar() {
  const g = new THREE.Group(); g.add(mesh(cyl(7.5, 7.5, 17, 40), mat('jamjar', () => ({ color: '#b51237', roughness: 0.1 })), 0, 8.5, 0), mesh(cyl(7, 7.5, 2, 40), mat('jamjar', () => ({})), 0, 18, 0), mesh(cyl(7.6, 7.6, 3, 40), mat('lid', () => ({ map: tex.gingham(), roughness: 0.9 })), 0, 20.5, 0), mesh(cyl(7.6, 7.6, 7, 40), painted(8), 0, 8.5, 0));
  return g;
}
function loaf() { const g = new THREE.Group(), crust = mat('crust', () => ({ color: '#b87434', roughness: 1 })), crumb = mat('crumb', () => ({ color: '#f4dcab', roughness: 1 })); g.add(mesh(rbox(34, 14, 15, 5), crust, 0, 7, 0)); for (let i = 0; i < 3; i++) { const s = mesh(rbox(2.4, 13, 14, 1.1), crumb, 21 + i * 4, 6 - i * 0.6, 0); s.rotation.z = -0.25 - i * 0.35; g.add(s); } return g; }
function toyBoat() { const g = new THREE.Group(), hull = mesh(cyl(1.5, 1, 1.1, 24), painted(0)); hull.scale.z = 1.8; g.add(hull, mesh(rbox(1.6, 1.1, 1.8, 0.2), painted(8), 0, 1, -0.5), mesh(cyl(0.35, 0.35, 1.2, 16), painted(2), 0, 2, -0.5)); return g; }
