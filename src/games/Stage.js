/** One running level: world, models, camera, your doll and everyone else's. */
import * as THREE from 'three';
import { World, STEP, SPEED } from '../sim/world.js';
import { partModel, dispose } from '../view/models.js';
import { Doll } from '../view/Doll.js';
import { buildScenery } from '../view/scenery.js';
import { sfx } from '../audio.js';

const v = new THREE.Vector3(), dir = new THREE.Vector3(), focus = new THREE.Vector3();

export class Stage {
  constructor(app, level) {
    this.app = app; this.level = level;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(58, 1, 0.1, 700);
    this.world = new World(level); this.models = new Map();
    this.scenery = buildScenery(this.scene, level.theme, { floor: level.floor });
    const hit = new Map([...this.world.solids, ...this.world.triggers].map((s) => [s.part, s]));
    for (const part of level.parts) { const m = partModel(part); this.scene.add(m); if (hit.has(part)) this.models.set(hit.get(part), m); }
    this.body = this.world.spawnBody();
    this.doll = new Doll(app.store.look, null); this.scene.add(this.doll.root);
    this.yaw = this.world.startYaw + Math.PI; this.pitch = 0.36; this.dist = 8.5; this.cam = this.body.pos.clone();
    this.others = new Map(); this.actors = []; this.puffs = []; this.watching = null;
    this.sendIn = 0; this.stepSound = 0; this.time = 0;
    for (const p of app.room?.people.values() || []) this.addOther(p);
    const inp = app.input;
    inp.onJump = () => this.body.pressJump(); inp.onRelease = () => this.body.releaseJump();
  }
  addOther(p) {
    if (this.others.has(p.id)) return;
    const o = { ...p, pos: new THREE.Vector3(...this.world.start), want: new THREE.Vector3(...this.world.start), yaw: 0, wantYaw: 0, speed: 0, air: false, doll: new Doll(p.look, p.name) };
    this.scene.add(o.doll.root); this.others.set(p.id, o);
  }
  dropOther(id) { const o = this.others.get(id); if (o) { o.doll.remove(); this.others.delete(id); } }
  netState(id, s) { const o = this.others.get(id); if (!o) return; o.want.set(s[0], s[1], s[2]); if (o.want.distanceTo(o.pos) > 6) o.pos.copy(o.want); o.wantYaw = s[3]; o.speed = s[4]; o.air = !!s[5]; }
  /** A computer player with a real body in this world. */
  addActor(name, look, offset = 0) {
    const a = { name, body: this.world.spawnBody(offset), doll: new Doll(look, name) };
    this.scene.add(a.doll.root); this.actors.push(a); return a;
  }
  emote(name) { this.doll.play(name); this.app.room?.say({ k: 'emote', e: name }); }

  puff(pos, color = '#ffffff', n = 9) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    const g = new THREE.Group(); g.position.copy(pos); g.userData.t = 0;
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(PUFF, mat); const a = i / n * Math.PI * 2; m.userData.v = new THREE.Vector3(Math.sin(a) * (1.5 + (i % 3)), 1.4 + (i % 4), Math.cos(a) * (1.5 + (i % 3))); g.add(m); }
    this.scene.add(g); this.puffs.push({ g, mat });
  }

  update(dt, playing) {
    const { input } = this.app, b = this.body;
    this.time += dt; input.idle += dt;
    this.yaw -= input.lookX; this.pitch = Math.max(-0.25, Math.min(1.3, this.pitch + input.lookY));
    this.dist = Math.max(4, Math.min(16, this.dist + input.zoom * 0.8)); input.lookX = input.lookY = input.zoom = 0;
    if (playing && !b.frozen) {
      const a = input.axis(), s = Math.sin(this.yaw), c = Math.cos(this.yaw);
      b.move.x = a.x * c - a.y * s; b.move.z = -a.x * s - a.y * c;
      if (input.touch && input.idle > 0.8 && a.y > -0.3) this.yaw -= a.x * dt * 1.1;     // drift round behind on touch
    } else b.move.x = b.move.z = 0;

    const n = Math.max(1, Math.ceil(dt / STEP));
    for (let i = 0; i < n; i++) { this.onStep?.(dt / n); this.world.step(dt / n); }

    for (const [s, m] of this.models) {
      if (s.moving) { m.position.copy(s.pos); m.quaternion.copy(s.quat); }
      if (s.kind === 'faller') { m.visible = !s.off; m.position.x = s.pos.x + (s.crumble && !s.off ? Math.sin(this.time * 70) * 0.05 : 0); }
      if (s.kind === 'coin') { m.visible = !s.taken; m.rotation.y = this.time * 2.2; m.position.y = s.pos.y + Math.sin(this.time * 2 + s.pos.x) * 0.12; }
      if (s.kind === 'flag') { const f = m.getObjectByName('flag'), k = Math.min(1, dt * 8); f.scale.x += ((s.raised ? 1.25 : 1) * f.userData.k - f.scale.x) * k; f.rotation.y = s.raised ? Math.sin(this.time * 3) * 0.25 : 0; }
      if (s.kind === 'finish') m.getObjectByName('swing').rotation.y = this.time * (s.rung ? 9 : 2);
    }
    for (const e of b.events.splice(0)) {
      if (e === 'land') { sfx('land'); } else if (e !== 'lava' && e !== 'fall') sfx(e);
      this.onEvent?.(e);
    }
    for (const a of this.actors) { for (const e of a.body.events.splice(0)) this.onActorEvent?.(a, e); if (!a.puppet) this.pose(a.doll, a.body, dt); }
    this.pose(this.doll, b, dt);
    if (b.grounded && Math.hypot(b.vel.x, b.vel.z) > 3 && (this.stepSound -= dt) < 0) { sfx('step'); this.stepSound = 0.23; }
    for (const o of this.others.values()) {
      const k = 1 - Math.exp(-14 * dt); o.pos.lerp(o.want, k);
      o.yaw += Math.atan2(Math.sin(o.wantYaw - o.yaw), Math.cos(o.wantYaw - o.yaw)) * k;
      o.doll.update(dt, { x: o.pos.x, y: o.pos.y, z: o.pos.z, yaw: o.yaw, speed: o.speed, air: o.air });
    }
    if (this.app.room && (this.sendIn -= dt) < 0) {
      this.sendIn = 1 / 15; const r = (x) => Math.round(x * 100) / 100;
      this.app.room.say({ k: 'st', s: [r(b.pos.x), r(b.pos.y), r(b.pos.z), r(b.yaw), r(Math.hypot(b.vel.x, b.vel.z)), b.air > 0.1 ? 1 : 0] });
    }
    this.puffs = this.puffs.filter((p) => {
      const t = (p.g.userData.t += dt); p.mat.opacity = Math.max(0, 1 - t / 0.7);
      for (const m of p.g.children) { m.position.copy(m.userData.v).multiplyScalar(t); m.position.y -= 5 * t * t; m.scale.setScalar(1 - t); }
      if (t < 0.7) return true; p.mat.dispose(); p.g.removeFromParent(); return false;
    });
    this.moveCamera(dt);
    this.scenery.update(this.world.t, focus);
  }
  pose(doll, b, dt) { doll.update(dt, { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw, speed: Math.min(SPEED * 1.2, Math.hypot(b.vel.x, b.vel.z)), air: b.air > 0.08 }); }
  moveCamera(dt) {
    const t = this.watching?.pos || this.body.pos;
    this.cam.x = t.x; this.cam.z = t.z; this.cam.y += (t.y - this.cam.y) * (1 - Math.exp(-11 * dt));
    if (Math.abs(this.cam.y - t.y) > 6) this.cam.y = t.y;
    focus.copy(this.cam); focus.y += 1.5;
    dir.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    const d = Math.max(1.6, this.world.raycast(focus, dir, this.dist + 0.4) - 0.4);
    this.near = this.near === undefined ? d : d < this.near ? d : this.near + (d - this.near) * (1 - Math.exp(-6 * dt));
    this.camera.position.copy(focus).addScaledVector(dir, this.near); this.camera.lookAt(focus);
    this.doll.rig.visible = this.near > 1.9;
  }
  destroy() {
    this.app.input.onJump = this.app.input.onRelease = null;
    for (const p of this.puffs) p.mat.dispose();
    this.puffs = []; for (const c of [...this.scene.children]) dispose(c); this.scenery.sun.shadow.map?.dispose();
  }
}
const PUFF = new THREE.SphereGeometry(0.16, 10, 10);
