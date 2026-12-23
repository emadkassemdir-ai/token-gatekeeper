import * as THREE from 'three';
import { Stage } from './Stage.js';
import { SHOP, onSale, period, income } from './factoryShop.js';
import { mesh, rbox, cyl, painted, steel, mat, partModel, dispose, coinModel } from '../view/models.js';
import { prop, bake } from '../view/assets.js';
import { label, hazard } from '../view/textures.js';
import { save } from '../store.js';
import { sfx } from '../audio.js';

const END = 13, FLOW = 5, BELT = 1.62, HUE = { p1: '#ffd9b0', p2: '#e9eefc', p3: '#fff0a8', p4: '#ffb8dc' };
const money = (n) => Math.floor(n).toLocaleString('en-GB');
const level = () => ({ name: 'Coin Factory', theme: 'city', floor: true, parts: [
  { k: 'start', p: [-10, 0.1, 12], s: [2, 0.2, 2], c: 8, y: 180 }, { k: 'block', p: [-2, 0.75, 0], s: [31, 1.5, 2], c: 9 },
  { k: 'bouncer', p: [-19, 0.4, 8], s: [3.4, 0.8, 3.4], c: 7 }, { k: 'deck', p: [16, 0.35, 0], s: [5, 0.7, 5], c: 1 }] });

/** Build a coin factory one floor pad at a time. Progress is saved. */
export class FactoryGame extends Stage {
  constructor(app) {
    super(app, level()); const s = app.store.factory;
    this.owned = new Set(s.owned.filter((id) => SHOP.some((x) => x.id === id))); this.money = s.money; this.heap = 0; this.items = []; this.pads = []; this.timers = {}; this.saveIn = 5; this.armed = true; this.gears = [];
    const geo = bake('coin'); geo.userData.shared = true;
    this.discs = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: '#7a4a00', emissiveIntensity: 0.25 }), 260); this.discs.castShadow = true; this.discs.frustumCulled = false; this.discs.count = 0; this.scene.add(this.discs);
    this.scene.add(mesh(rbox(30.4, 0.12, 1.3, 0.04), mat('belt', () => ({ color: '#2a3350' })), -2, 1.52, 0)); this.ribs = [];
    for (let i = 0; i < 20; i++) { const m = mesh(rbox(0.16, 0.05, 1.3, 0.02), steel(), 0, 1.6, 0); m.castShadow = false; this.scene.add(m); this.ribs.push(m); }
    for (const z of [-0.84, 0.84]) this.scene.add(mesh(rbox(31, 0.34, 0.2, 0.05), painted(2), -2, 1.66, z));
    for (const [n, x, z, k] of [['box_a', 19.5, -3, 3], ['box_c', 17.6, -4, 3.2], ['box_b', 20, 2.6, 2.6], ['barrel_blue', 12, -4.5, 1.8], ['barrel_red', 10, -5, 1.8], ['target', -21, 1, 1.2]]) { const o = prop(n, k); o.position.set(x, n.startsWith('barrel') ? 0.9 : 0, z); this.scene.add(o); }
    this.pile = new THREE.Group(); this.pile.position.set(16, 0.75, 0); this.scene.add(this.pile);
    for (let i = 0; i < 46; i++) { const c = coinModel(1.1), a = i * 2.4, r = 1.9 * Math.sqrt((i % 23) / 23) * (i < 23 ? 1 : 0.6); c.position.set(Math.sin(a) * r, 0.1 + (i < 23 ? 0 : 0.35) + (1.9 - r) * 0.42, Math.cos(a) * r); c.rotation.set(1.25 + Math.sin(i) * 0.4, a, 0); this.pile.add(c); }
    this.till = this.makePad(16, 6, 5, 'Collect'); this.cheer = label('Bounce for extra coins'); this.cheer.position.set(-19, 2.6, 8); this.scene.add(this.cheer);
    for (const id of this.owned) this.install(SHOP.find((x) => x.id === id), true);
    this.restock();
  }
  makePad(x, z, c, text) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.add(mesh(cyl(1.4, 1.5, 0.14), painted(c), 0, 0.07, 0), mesh(cyl(1.1, 1.1, 0.16), painted(8), 0, 0.08, 0), mesh(cyl(0.8, 0.8, 0.18), painted(c), 0, 0.09, 0));
    const l = label(text); l.position.y = 2.2; g.add(l); this.scene.add(g); return { g, x, z };
  }
  restock() { for (const p of this.pads) dispose(p.g); this.pads = onSale(this.owned).map((item) => ({ ...this.makePad(item.x, 5, 3, `${item.name}: ${item.cost ? money(item.cost) : 'free'}`), item })); }
  install(item, quiet) {
    const g = new THREE.Group(), gear = (x, y, z, r, c) => { const w = mesh(cyl(r, r, 0.3, 8), painted(c), x, y, z); w.rotation.x = Math.PI / 2; g.add(w); this.gears.push(w); };
    if (item.value) {
      const n = Number(item.id[1]), c = [5, 4, 6, 7][n - 1], k = 0.9 + n * 0.08;
      for (const z of [-1.5, 1.5]) for (const x of [-0.9, 0.9]) g.add(mesh(rbox(0.3, 3.8, 0.3, 0.06), steel(), x, 1.9, z));
      g.add(mesh(rbox(2.6 * k, 1.8, 3.8, 0.24), painted(c), 0, 4.4, 0), mesh(rbox(2.7 * k, 0.4, 3.9, 0.1), mat('stripe', () => ({ map: hazard() })), 0, 3.6, 0), mesh(cyl(0.7, 0.45, 0.7), steel(), 0, 3.2, 0)); gear(0, 4.5, 2, 0.7, 2);
      for (let i = 0; i < n; i++) { const b = prop(['barrel_yellow', 'barrel_red', 'barrel_blue'][i % 3], 1.15); b.position.set(0, 5.85, (i - (n - 1) / 2) * 1.15); g.add(b); }
    } else if (item.mul) {
      const c = { g1: 4, g2: 2, g3: 7 }[item.id]; for (const z of [-1.5, 1.5]) g.add(mesh(rbox(1.3, 3.7, 0.7, 0.16), painted(c), 0, 1.85, z)); g.add(mesh(rbox(1.7, 1, 4, 0.24), painted(c), 0, 3.9, 0)); gear(0, 2.9, 0, 0.55, 8);
      const l = label(`x${item.mul}`, { size: 56, bg: '#f2453d' }); l.position.y = 5.1; g.add(l);
    } else if (item.id === 'fast') { const m = prop('barrel_blue', 2.6); m.position.y = 1.3; g.add(m); gear(0, 1.4, 1.5, 0.9, 2); gear(0.9, 2.6, 1.5, 0.55, 0); }
    else { const f = partModel({ k: 'finish', p: [0, 0, 0], s: [4, 3.4, 1.6], c: 2 }); f.scale.setScalar(1.7); f.position.y = 3; g.add(f); this.arch = f.getObjectByName('swing'); }
    g.position.set(item.x, 0, item.id === 'arch' ? -7 : 0); this.scene.add(g); if (!quiet) { sfx('buy'); this.puff(new THREE.Vector3(item.x, 3, 2), '#ffc928', 16); }
  }
  drop(item) { if (this.items.length < 255) this.items.push({ x: item.x, y: 3, vy: 0, value: item.value, hue: HUE[item.id], z: Math.sin(this.time * 9) * 0.2, r: this.time * 7 }); }
  onEvent(e) { if (e === 'bounce') { const top = SHOP.filter((s) => s.value && this.owned.has(s.id)).pop(); if (top) for (let i = 0; i < 2; i++) this.drop({ ...top, x: -14 + i * 0.8 }); } if (e === 'fall') this.body.respawn(); }
  update(dt, playing) {
    super.update(dt, playing); const b = this.body, every = period(this.owned);
    for (const s of SHOP) if (s.value && this.owned.has(s.id) && (this.timers[s.id] = (this.timers[s.id] ?? every) - dt) <= 0) { this.timers[s.id] += every; this.drop(s); }
    const mul = SHOP.filter((s) => s.mul && this.owned.has(s.id));
    this.items = this.items.filter((m) => {
      const was = m.x; m.vy -= 22 * dt; m.y = Math.max(BELT, m.y + m.vy * dt); if (m.y === BELT) { m.vy = 0; m.x += FLOW * dt; }
      for (const g of mul) if (was < g.x && m.x >= g.x) { m.value *= g.mul; m.hue = { g1: '#ffffff', g2: '#ffd21f', g3: '#ff8ad0' }[g.id]; }
      if (m.x < END) return true; this.heap += m.value; return false;
    });
    this.discs.count = this.items.length; this.items.forEach((m, i) => { this.discs.setMatrixAt(i, M.compose(V.set(m.x, m.y + 0.12, m.z), Q.setFromEuler(E.set(Math.PI / 2, 0, m.r)), W.setScalar(0.95))); this.discs.setColorAt(i, C.set(m.hue)); }); this.discs.instanceMatrix.needsUpdate = true; if (this.discs.instanceColor) this.discs.instanceColor.needsUpdate = true;
    this.ribs.forEach((m, i) => { m.position.x = -17 + ((i * 1.5 + this.time * FLOW) % 30); });
    const n = this.heap < 1 ? 0 : Math.min(46, Math.ceil(Math.log2(1 + this.heap) * 4)); this.pile.children.forEach((c, i) => { c.visible = i < n; });
    for (const g of this.gears) g.rotation.y += dt * 2.4; if (this.arch) this.arch.rotation.y = this.time * 2;

    const on = (p) => b.grounded && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.5;
    if (on(this.till) && this.heap >= 1) { this.money += this.heap; this.app.toast(`Collected ${money(this.heap)}`); this.heap = 0; sfx('coin'); this.persist(); }
    const pad = this.pads.find(on); if (!pad) this.armed = true;
    else if (this.armed) {
      this.armed = false; const { item } = pad;
      if (this.money >= item.cost) { this.money -= item.cost; this.owned.add(item.id); this.install(item); this.restock(); this.persist(); if (item.id === 'arch') { sfx('win'); this.app.award(300); this.app.results('Factory finished!', ['It runs itself from here.', 'Come back and bounce whenever you like.'], 300); } }
      else this.app.toast(`${money(item.cost - this.money)} more needed for ${item.name}`);
    }
    if ((this.saveIn -= dt) < 0) { this.saveIn = 5; this.persist(); }
    const rate = income(this.owned); this.app.hud(`$${money(this.money)}`, this.heap >= 1 ? `$${money(this.heap)} waiting to collect` : rate ? `Making $${rate.toFixed(1)} a second` : 'Step on the green pad');
  }
  persist() { this.app.store.factory = { money: this.money, owned: [...this.owned] }; save(); }
  destroy() { this.money += this.heap; this.heap = 0; this.persist(); super.destroy(); }
}
const M = new THREE.Matrix4(), C = new THREE.Color(), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler();
