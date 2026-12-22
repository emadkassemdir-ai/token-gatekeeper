import * as THREE from 'three';
import { Doll } from '../view/Doll.js';
import { buildScenery } from '../view/scenery.js';
import { partModel, buttonModel, dispose } from '../view/models.js';

/** The menu's backdrop: your doll on a heap of toys. */
export class HomeScene {
  constructor(look) {
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 420); this.scenery = buildScenery(this.scene, 'mat', { floor: true, clear: true });
    const add = (k, p, s, c, y = 0, x) => { const m = partModel({ k, p, s, c, y, x }); this.scene.add(m); return m; };
    add('book', [0, 0.5, 0], [6.4, 1, 4.6], 4, 8); add('book', [0.1, 1.4, 0], [5.4, 0.8, 4], 0, -9); add('book', [0, 2.15, 0], [4.4, 0.7, 3.4], 2, 5);
    add('spool', [-3.6, 1, 2.6], [2.2, 2, 2.2], 7); add('pencil', [3.4, 0.4, 3.4], [0.8, 0.8, 7], 0, 64); add('block', [4.6, 1.1, -1.4], [2.2, 2.2, 2.2], 5, 24); add('block', [4.3, 2.9, -1.3], [1.4, 1.4, 1.4], 2, -12); add('cushion', [-4.8, 0.5, -1.4], [3, 1, 3], 6, 20); add('cracker', [-1.4, 0.2, 4], [1.8, 0.35, 1.8], 1, 30);
    [[1.6, 0.12, 4.6, 0], [2.6, 0.12, 5.3, 5], [-3.2, 0.12, 4.9, 2]].forEach(([x, y, z, c]) => { const b = buttonModel(c, 0.5); b.rotation.x = -Math.PI / 2; b.position.set(x, y, z); this.scene.add(b); });
    this.doll = new Doll(look); this.scene.add(this.doll.root); this.t = 0; this.next = 1.2; this.close = 0; this.spin = 0; this.turn = 0;
  }
  update(dt, aspect, dressing) {
    this.t += dt; if ((this.next -= dt) < 0 && !dressing) { this.next = 6; this.doll.play(['Wave', 'Dance', 'Bow'][Math.floor(this.t / 6) % 3]); }
    this.turn += (this.spin - this.turn) * Math.min(1, dt * 8); if (!dressing) this.spin *= 0.95;
    this.doll.update(dt, { x: 0, y: 2.52, z: 0, yaw: 0.22 + this.turn, speed: 0, air: false });
    this.close += ((dressing ? 1 : 0) - this.close) * Math.min(1, dt * 6); const k = this.close, wide = aspect > 1, d = (wide ? 17.5 : 23) * (1 - k * (wide ? 0.42 : 0.5));
    this.camera.position.set(0.8, 3.1 + k * 1.4, d); this.camera.lookAt(0, 3 + k * 0.4, 0);
    // Slide the picture off-centre so the menu never covers the doll.
    const W = 1000 * aspect; this.camera.setViewOffset(W, 1000, wide ? -W * 0.22 : 0, wide ? 60 * (1 - k) : 230 * k - 10 * (1 - k), W, 1000); this.scenery.update(this.t, new THREE.Vector3(0, 2, 0));
  }
  destroy() { for (const c of [...this.scene.children]) dispose(c); this.scenery.sun.shadow.map?.dispose(); }
}
