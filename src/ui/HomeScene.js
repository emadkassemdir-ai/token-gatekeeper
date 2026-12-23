import * as THREE from 'three';
import { Doll } from '../view/Doll.js';
import { buildScenery } from '../view/scenery.js';
import { prop } from '../view/assets.js';
import { partModel, dispose } from '../view/models.js';

/** The menu's backdrop: your hero on a sky island, with friends behind. */
export class HomeScene {
  constructor(look) {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 700); this.scenery = buildScenery(this.scene, 'sky', { towns: 0 });
    const add = (k, p, s, c, y = 0) => { const m = partModel({ k, p, s, c, y }); this.scene.add(m); return m; }, put = (n, k, x, y, z, ry = 0) => { const o = prop(n, k); o.position.set(x, y, z); o.rotation.y = ry; this.scene.add(o); return o; };
    add('island', [0, -0.4, 0], [13, 0.8, 11], 3); add('block', [3.6, 0.5, -1.6], [2.4, 1, 2.4], 5, 14); add('barrel', [-3.7, 0.8, -1.8], [1.6, 1.6, 1.6], 0); add('flag', [4.9, 1.5, 0.9], [1.6, 3, 1.6], 6); add('block', [10, 2.4, -9], [4, 1, 4], 7, 20); add('deck', [15, 4.4, -14], [4, 0.6, 3], 1, -20);
    put('bush', 3.4, -5, 0, 0.6); put('bush', 2.6, 5, 0, -1.6);
    const town = new THREE.Group(); town.position.set(30, 1, -62); town.scale.setScalar(1.5); this.scene.add(town); town.add(partModel({ k: 'island', p: [0, 0, 0], s: [24, 1.6, 24], c: 3 })); [['A', -6, 2], ['D', 0, -4], ['H', 6, 1], ['C', 1, 5]].forEach(([n, x, z], i) => { const o = prop(`building_${n}`, 3.1); o.position.set(x, 0.8, z); o.rotation.y = i * 0.2 - 0.3; town.add(o); });
    this.coins = [[10, 3.9, -9], [15, 5.7, -14], [-2.6, 1, 2.6], [2.5, 0.9, 3], [3.6, 2, -1.6]].map(([x, y, z]) => put('coin', 0.95, x, y, z));
    this.doll = new Doll(look); this.scene.add(this.doll.root);
    const heroes = ['barbarian', 'mage', 'warbones', 'rogue', 'bones', 'knight'].filter((x) => x !== look.hero).slice(0, 3);
    this.pals = [[-2.3, 0, -1.9, 0.35], [2, 0, -2.3, -0.2], [3.6, 1, -1.6, -0.35]].map(([x, y, z, yaw], i) => { const d = new Doll({ hero: heroes[i], gear: ['Shield', 'Staff', 'Axe'][i] }); this.scene.add(d.root); if (i === 1) d.play('Cheer'); return { d, x, y, z, yaw }; });
    this.coins[4].visible = false; this.t = 0; this.next = 1; this.close = 0; this.spin = 0; this.turn = 0;
  }
  update(dt, aspect, dressing) {
    this.t += dt; if ((this.next -= dt) < 0) { this.next = 5; if (!dressing) this.doll.play('Cheer'); this.pals[Math.floor(this.t / 5) % 3].d.play('Cheer'); }
    this.turn += (this.spin - this.turn) * Math.min(1, dt * 8); if (!dressing) this.spin *= 0.96;
    this.doll.update(dt, { x: 0, y: 0, z: 1, yaw: 0.1 + this.turn, speed: 0, air: false }); for (const p of this.pals) p.d.update(dt, { ...p, speed: 0, air: false });
    this.coins.forEach((c, i) => { c.rotation.y = this.t * 2 + i; });
    this.close += ((dressing ? 1 : 0) - this.close) * Math.min(1, dt * 6); const k = this.close, wide = aspect > 1, d = (wide ? 12.5 : 17) * (1 - k * 0.42);
    this.camera.position.set(0.3, 2.3 - k * 0.5, 1 + d); this.camera.lookAt(0, 1.5 - k * 0.55, 0);
    const W = 1000 * aspect; this.camera.setViewOffset(W, 1000, wide ? -W * 0.2 : 0, wide ? 170 * (1 - k) : 230 * k + 10 * (1 - k), W, 1000); this.scenery.update(this.t, new THREE.Vector3(0, 1, 0));
  }
  destroy() { for (const c of [...this.scene.children]) dispose(c); this.scenery.sun.shadow.map?.dispose(); }
}
