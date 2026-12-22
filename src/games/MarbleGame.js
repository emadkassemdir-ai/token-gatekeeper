import * as THREE from 'three';
import { Stage } from './Stage.js';
import { SHOP, onSale, period, income, multiplier } from './marbleShop.js';
import { mesh, rbox, cyl, ball, painted, bare, brass, mat, partModel, dispose } from '../view/models.js';
import { label } from '../view/textures.js';
import { save } from '../store.js';
import { sfx } from '../audio.js';

const END = 13, FLOW = 5, HUE = ['#e5482d', '#62b6d9', '#5fa845', '#7a4a8c'];
const slope = (x) => 2.15 - (x + 18) * 0.022;
const money = (n) => Math.floor(n).toLocaleString('en-GB');

function level() {
  const parts = [{ k: 'start', p: [-10, 0.1, 12], s: [2, 0.2, 2], c: 8, y: 180 }, { k: 'block', p: [-2, 0.75, 0], s: [31, 1.5, 1.7], c: 4 },
    { k: 'cushion', p: [-19, 0.4, 8], s: [3.4, 0.8, 3.4], c: 6 }, { k: 'spool', p: [16, 0.7, 0], s: [4.6, 1.4, 4.6], c: 9 }];
  return { name: 'Marble Works', theme: 'desk', floor: true, parts };
}

/** Build a marble factory one floor pad at a time. Progress is saved. */
export class MarbleGame extends Stage {
  constructor(app) {
    super(app, level()); const s = app.store.marble;
    this.owned = new Set(s.owned.filter((id) => SHOP.some((x) => x.id === id))); this.money = s.money; this.bowl = 0; this.marbles = []; this.pads = []; this.timers = {}; this.saveIn = 5; this.armed = true;
    this.balls = new THREE.InstancedMesh(ball(0.3, 18), new THREE.MeshStandardMaterial({ roughness: 0.08, metalness: 0.1 }), 260); this.balls.castShadow = true; this.balls.frustumCulled = false; this.balls.count = 0; this.scene.add(this.balls);
    for (const z of [-0.62, 0.62]) { const rail = mesh(rbox(31, 0.3, 0.2, 0.06), bare(), -2, slope(-2) - 0.1, z); rail.rotation.z = -0.022; this.scene.add(rail); }
    for (let i = 0; i < 12; i++) for (const z of [-0.86, 0.86]) { const d = mesh(cyl(0.52, 0.52, 0.08), painted([8, 2, 7, 5][i % 4]), -16 + i * 2.55, 0.78, z); d.rotation.x = Math.PI / 2; this.scene.add(d); }
    this.heap = mesh(ball(1, 28), mat('heap', () => ({ color: '#62b6d9', roughness: 0.1 })), 16, 1.4, 0); this.scene.add(this.heap);
    this.till = this.makePad(16, 5, 5, 'Collect'); this.cheer = label('Bounce for extra marbles', { size: 36 }); this.cheer.position.set(-19, 2.6, 8); this.scene.add(this.cheer);
    for (const id of this.owned) this.install(SHOP.find((x) => x.id === id), true);
    this.restock();
  }
  makePad(x, z, c, text) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.add(mesh(cyl(1.35, 1.45, 0.14), painted(c), 0, 0.07, 0), mesh(cyl(1.02, 1.02, 0.16), painted(8), 0, 0.08, 0));
    const l = label(text, { size: 38 }); l.position.y = 2.1; g.add(l); this.scene.add(g); return { g, x, z };
  }
  restock() {
    for (const p of this.pads) dispose(p.g);
    this.pads = onSale(this.owned).map((item) => ({ ...this.makePad(item.x, 5, 3, `${item.name}: ${item.cost ? money(item.cost) : 'free'}`), item }));
  }
  install(item, quiet) {
    const g = new THREE.Group(), y = slope(item.x);
    if (item.value) {
      const c = [0, 5, 3, 6][Number(item.id[1]) - 1];
      for (const z of [-1.5, 1.5]) g.add(mesh(rbox(0.4, 4.6, 0.4, 0.1), bare(), 0, 2.3, z)); g.add(mesh(rbox(2.5, 1.7, 3.6, 0.3), painted(c), 0, 4.6, 0), mesh(cyl(0.42, 0.7, 0.8), brass(), 0, 3.45, 0));
      const gear = mesh(cyl(0.8, 0.8, 0.3, 8), brass(), 0, 4.6, 1.95); gear.rotation.x = Math.PI / 2; gear.name = 'gear'; g.add(gear, mesh(cyl(0.9, 0.5, 0.9), painted(8), 0, 5.8, 0));
    } else if (item.mul) {
      const c = { g1: 7, g2: 5, g3: 2 }[item.id]; for (const z of [-1.4, 1.4]) g.add(mesh(rbox(1, 3.6, 0.6, 0.2), painted(c), 0, 1.8, z)); g.add(mesh(rbox(1.5, 0.9, 3.6, 0.3), painted(c), 0, 3.8, 0));
      const l = label(`×${item.mul}`, { size: 46, bg: '#e5482d' }); l.position.set(0, 4.9, 0); g.add(l);
      const brush = mesh(cyl(0.5, 0.5, 1.4, 14), painted(8), 0, 3.0, 0); brush.rotation.x = Math.PI / 2; brush.name = 'gear'; g.add(brush);
    } else if (item.id === 'fast') { g.add(mesh(rbox(2, 2.6, 2.4, 0.3), painted(1), 0, 1.3, 0)); for (const [s, dy] of [[1, 1.6], [0.6, 2.9]]) { const w = mesh(cyl(s, s, 0.3, 10), brass(), 0.2, dy, 1.4); w.rotation.x = Math.PI / 2; w.name = 'gear'; g.add(w); } }
    else { const b = partModel({ k: 'bell', p: [0, 0, 0], s: [2, 2.6, 2], c: 2 }); b.scale.setScalar(2.2); b.position.y = 2.9; g.add(b); this.bell = b; }
    g.position.set(item.x, 0, item.id === 'bell' ? -4.5 : 0); this.scene.add(g);
    (this.gears ||= []); g.traverse((o) => { if (o.name === 'gear') this.gears.push(o); });
    if (!quiet) { sfx('buy'); this.puff(new THREE.Vector3(item.x, y + 1.5, 1), '#ffcf4d', 14); }
  }
  drop(item) { if (this.marbles.length < 255) this.marbles.push({ x: item.x, y: 3.1, vy: 0, value: item.value, hue: HUE[Number(item.id[1]) - 1], z: Math.sin(this.time * 9) * 0.12 }); }
  onEvent(e) { if (e === 'bounce') { const top = SHOP.filter((s) => s.value && this.owned.has(s.id)).pop(); if (top) for (let i = 0; i < 2; i++) this.drop({ ...top, x: -14 + i * 0.8 }); } if (e === 'fall') this.body.respawn(); }
  update(dt, playing) {
    super.update(dt, playing); const { store } = this.app, b = this.body, every = period(this.owned);
    for (const s of SHOP) if (s.value && this.owned.has(s.id) && (this.timers[s.id] = (this.timers[s.id] ?? every) - dt) <= 0) { this.timers[s.id] += every; this.drop(s); }
    const mul = SHOP.filter((s) => s.mul && this.owned.has(s.id));
    this.marbles = this.marbles.filter((m) => {
      const was = m.x, floor = slope(m.x) + 0.12; m.vy -= 18 * dt; m.y = Math.max(floor, m.y + m.vy * dt); if (m.y === floor) { m.vy = 0; m.x += FLOW * dt; }
      for (const g of mul) if (was < g.x && m.x >= g.x) { m.value *= g.mul; m.hue = { g1: '#f08a9b', g2: '#ffffff', g3: '#ffc22e' }[g.id]; }
      if (m.x < END) return true; this.bowl += m.value; return false;
    });
    this.balls.count = this.marbles.length; this.marbles.forEach((m, i) => { this.balls.setMatrixAt(i, M.makeTranslation(m.x, m.y, m.z)); this.balls.setColorAt(i, C.set(m.hue)); }); this.balls.instanceMatrix.needsUpdate = true; if (this.balls.instanceColor) this.balls.instanceColor.needsUpdate = true;
    const fill = Math.min(1, Math.log10(1 + this.bowl) / 4); this.heap.visible = this.bowl > 0; this.heap.scale.set(0.7 + fill * 1.3, 0.25 + fill * 1.3, 0.7 + fill * 1.3);
    for (const g of this.gears || []) g.rotation.y += dt * 2; if (this.bell) this.bell.getObjectByName('swing').rotation.z = Math.sin(this.time * 4) * 0.35;

    const on = (p) => b.grounded && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < 1.5;
    if (on(this.till) && this.bowl >= 1) { this.money += this.bowl; this.app.toast(`Collected ${money(this.bowl)}`); this.bowl = 0; sfx('button'); this.persist(); }
    const pad = this.pads.find(on); if (!pad) this.armed = true;
    else if (this.armed) {
      this.armed = false; const { item } = pad;
      if (this.money >= item.cost) { this.money -= item.cost; this.owned.add(item.id); this.install(item); this.restock(); this.persist(); if (item.id === 'bell') { sfx('bell'); this.app.award(300); this.app.results('Factory finished!', ['Marble Works runs itself now.', 'Come back and bounce whenever you like.'], 300); } }
      else this.app.toast(`${money(item.cost - this.money)} more needed for ${item.name}`);
    }
    if ((this.saveIn -= dt) < 0) { this.saveIn = 5; this.persist(); }
    const rate = income(this.owned); this.app.hud(`${money(this.money)} marbles`, this.bowl >= 1 ? `${money(this.bowl)} waiting in the bowl` : rate ? `Making ${rate.toFixed(1)} a second` : 'Step on the green pad');
  }
  persist() { this.app.store.marble = { money: this.money, owned: [...this.owned] }; save(); }
  destroy() { this.money += this.bowl; this.bowl = 0; this.persist(); super.destroy(); }
}
const M = new THREE.Matrix4(), C = new THREE.Color();
