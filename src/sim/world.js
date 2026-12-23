/**
 * World: movement and collision, with no rendering in it, so tests can run it in Node.
 *
 * A doll is two stacked spheres. Solids are oriented boxes or upright cylinders.
 * Moving parts are pure functions of world time, so everyone in a room who
 * shares a clock sees the same platforms in the same places.
 */
import { Vector3, Quaternion, Euler } from 'three';
import { KINDS } from './parts.js';

export const STEP = 1 / 120;
export const RADIUS = 0.42;
export const HEIGHT = 1.6;
export const SPEED = 7;
export const JUMP = 10.6;
export const GRAVITY = 26;
const BOUNCE = 17.5;
const FLOOR_NORMAL = 0.6;

const c = new Vector3(), l = new Vector3(), q = new Vector3(), n = new Vector3(), sv = new Vector3();
const euler = new Euler();
const UP = new Vector3(0, 1, 0);

export class Solid {
  constructor(part) {
    const kind = KINDS[part.k];
    this.part = part;
    this.kind = part.k;
    this.round = !!kind.round;
    this.home = new Vector3(...part.p);
    this.pos = this.home.clone();
    this.half = new Vector3(...part.s).multiplyScalar(0.5);
    this.reach = this.half.length();
    this.quat = new Quaternion().setFromEuler(euler.set((part.x || 0) * Math.PI / 180, (part.y || 0) * Math.PI / 180, 0, 'YXZ'));
    this.baseQuat = this.quat.clone();
    this.inv = this.quat.clone().invert();
    this.vel = new Vector3();
    this.spin = part.w || 0;
    this.moving = !!part.m || !!this.spin;
    this.crumble = 0;   // seconds since a faller was first stood on
    this.off = false;
  }
  place(t) {
    const m = this.part.m;
    if (m) {
      const w = 2 * Math.PI / m.T, a = w * t + 2 * Math.PI * m.o;
      this.pos.copy(this.home); this.pos[m.a] += Math.sin(a) * m.d;
      this.vel.set(0, 0, 0); this.vel[m.a] = Math.cos(a) * m.d * w;
    }
    if (this.spin) {
      this.quat.setFromAxisAngle(UP, this.spin * t).multiply(this.baseQuat);
      this.inv.copy(this.quat).invert();
    }
  }
  velocityAt(p, out) {
    out.copy(this.vel);
    if (this.spin) { out.x += this.spin * (p.z - this.pos.z); out.z -= this.spin * (p.x - this.pos.x); }
    return out;
  }
  get top() { return this.pos.y + this.half.y; }
}

export class Body {
  constructor(pos = [0, 1, 0]) {
    this.pos = new Vector3(...pos);
    this.vel = new Vector3();
    this.base = new Vector3();        // velocity borrowed from whatever we stand on
    this.move = { x: 0, z: 0 };       // wanted direction, length 0..1
    this.jumpHeld = false;
    this.buffer = 0; this.coyote = 0; this.stun = 0; this.air = 0;
    this.grounded = false; this.ground = null; this.yaw = 0;
    this.speed = SPEED;
    this.spawn = this.pos.clone(); this.spawnYaw = 0;
    this.frozen = false;
    this.events = [];                 // read and cleared by the game each frame
  }
  pressJump() { this.buffer = 0.13; this.jumpHeld = true; }
  releaseJump() { this.jumpHeld = false; }
  respawn() {
    this.pos.copy(this.spawn); this.vel.set(0, 0, 0); this.base.set(0, 0, 0);
    this.yaw = this.spawnYaw; this.stun = 0; this.ground = null; this.grounded = false; this.buffer = 0;
  }
}

export class World {
  constructor(level) {
    this.level = level;
    this.t = 0;
    this.solids = [];
    this.triggers = [];
    this.bodies = [];
    this.killY = level.kill ?? (level.floor === false ? -9 : -14);
    this.start = [0, 1, 0]; this.startYaw = 0;
    if (level.floor) this.addSolid({ k: 'block', p: [0, -1, 0], s: [160, 2, 160], c: 8, hidden: true });
    for (const part of level.parts) this.add(part);
  }
  add(part) {
    if (KINDS[part.k].solid) return this.addSolid(part);
    const trig = { part, kind: part.k, pos: new Vector3(...part.p), half: new Vector3(...part.s).multiplyScalar(0.5), taken: false };
    if (part.k === 'start') { this.start = [part.p[0], part.p[1] + 0.1, part.p[2]]; this.startYaw = (part.y || 0) * Math.PI / 180; }
    else this.triggers.push(trig);
    return trig;
  }
  addSolid(part) { const s = new Solid(part); s.place(this.t); this.solids.push(s); return s; }
  removeSolid(s) { const i = this.solids.indexOf(s); if (i >= 0) this.solids.splice(i, 1); }

  spawnBody(offset = 0) {
    const b = new Body(this.start);
    b.pos.x += offset; b.spawn.copy(b.pos); b.yaw = b.spawnYaw = this.startYaw;
    this.bodies.push(b);
    return b;
  }

  /** Jump the shared clock (used when a guest syncs to the host). */
  setTime(t) { this.t = t; for (const s of this.solids) if (s.moving) s.place(t); }

  step(dt = STEP) {
    this.t += dt;
    for (const s of this.solids) {
      if (s.moving) s.place(this.t);
      if (s.crumble > 0) {
        s.crumble += dt;
        if (!s.off && s.crumble > 0.7) s.off = true;
        if (s.crumble > 3.7) { s.crumble = 0; s.off = false; }
      }
    }
    for (const b of this.bodies) if (!b.frozen) this.stepBody(b, dt);
  }

  stepBody(b, dt) {
    const wasGrounded = b.grounded;
    b.buffer -= dt; b.coyote -= dt; b.stun -= dt;

    // Steering: snappy on the ground, softer in the air, softer still when knocked.
    const grip = b.stun > 0 ? 1.5 : wasGrounded ? 16 : 7;
    const k = 1 - Math.exp(-grip * dt);
    b.vel.x += (b.move.x * b.speed - b.vel.x) * k;
    b.vel.z += (b.move.z * b.speed - b.vel.z) * k;
    if (Math.hypot(b.move.x, b.move.z) > 0.1) {
      const want = Math.atan2(b.move.x, b.move.z);
      const d = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
      b.yaw += d * (1 - Math.exp(-14 * dt));
    }

    if (b.buffer > 0 && b.coyote > 0) {
      b.vel.y = JUMP + Math.max(0, b.base.y);
      b.base.y = 0; b.buffer = 0; b.coyote = 0; b.grounded = false;
      b.events.push('jump');
    } else if (wasGrounded) {
      b.vel.y = -6;                              // stay glued to ramps on the way down
    }
    const cut = b.vel.y > 0 && !b.jumpHeld && !b.sprung ? 2.2 : 1;   // let go early for a short hop
    b.vel.y = Math.max(-28, b.vel.y - GRAVITY * cut * dt);
    if (b.vel.y <= 0) b.sprung = false;

    b.pos.x += (b.vel.x + b.base.x) * dt;
    b.pos.y += (b.vel.y + b.base.y) * dt;
    b.pos.z += (b.vel.z + b.base.z) * dt;

    const jumped = b.vel.y > 0;
    b.grounded = false; b.ground = null;
    let hazard = false;
    for (const s of this.solids) {
      if (s.off) continue;
      const far = s.reach + HEIGHT + 0.2;
      if (Math.abs(b.pos.x - s.pos.x) > far || Math.abs(b.pos.y + 0.8 - s.pos.y) > far || Math.abs(b.pos.z - s.pos.z) > far) continue;
      for (let i = 0; i < 2; i++) {
        c.set(b.pos.x, b.pos.y + (i ? HEIGHT - RADIUS : RADIUS), b.pos.z);
        const depth = push(s, c);
        if (depth <= 0) continue;
        if (s.kind === 'lava') { hazard = true; continue; }
        s.velocityAt(c, sv);
        if (n.y > FLOOR_NORMAL && !i) {
          if (jumped && b.vel.y > sv.y) continue;
          b.pos.y += depth / n.y;                // straight up, so nobody slides off edges or ramps
          if (s.kind === 'bouncer') {
            b.vel.y = BOUNCE; b.sprung = true; b.coyote = 0; b.base.set(0, 0, 0); b.events.push('bounce');
            continue;
          }
          if (s.kind === 'faller' && !s.crumble) { s.crumble = 0.001; b.events.push('crack'); }
          b.grounded = true; b.ground = s; b.base.copy(sv);
        } else {
          b.pos.addScaledVector(n, depth);
          const into = (b.vel.x - sv.x) * n.x + (b.vel.y - sv.y) * n.y + (b.vel.z - sv.z) * n.z;
          if (into < 0) b.vel.addScaledVector(n, -into);
          if (s.kind === 'spinner' && b.stun <= 0 && Math.hypot(sv.x, sv.z) > 1.5) {
            b.vel.x += n.x * 9; b.vel.z += n.z * 9; b.vel.y = 6; b.stun = 0.55; b.events.push('knock');
          }
        }
      }
    }

    if (b.grounded) {
      if (!wasGrounded && b.air > 0.2) b.events.push('land');
      b.coyote = 0.1; b.air = 0;
    } else {
      if (wasGrounded && b.vel.y < 0) b.vel.y = Math.max(b.vel.y, -1);
      b.air += dt; b.base.y = 0;
      const drag = Math.exp(-0.8 * dt); b.base.x *= drag; b.base.z *= drag;
    }
    if (hazard) b.events.push('lava');
    else if (b.pos.y < this.killY) b.events.push('fall');
  }

  /** Triggers (flags, coins, finish) this body is touching. */
  touching(b) {
    return this.triggers.filter((t) => !t.taken &&
      Math.abs(b.pos.x - t.pos.x) < t.half.x + RADIUS && Math.abs(b.pos.z - t.pos.z) < t.half.z + RADIUS &&
      b.pos.y < t.pos.y + t.half.y && b.pos.y + HEIGHT > t.pos.y - t.half.y);
  }

  /** Height of the highest standable surface below (x, y, z), or null. */
  groundBelow(x, y, z, drop = 1.2) {
    let best = null;
    for (const s of this.solids) {
      if (s.off || s.kind === 'lava') continue;
      l.set(x - s.pos.x, 0, z - s.pos.z);
      if (Math.abs(l.x) > s.reach || Math.abs(l.z) > s.reach) continue;
      const h = rayDown(s, x, y + 0.6, z);
      if (h !== null && h > y - drop && (best === null || h > best)) best = h;
    }
    return best;
  }

  /** Distance along a ray to the first solid, for keeping the camera out of walls. */
  raycast(o, dir, max) {
    let best = max;
    for (const s of this.solids) {
      if (s.off) continue;
      const t = rayHit(s, o, dir);
      if (t !== null && t < best) best = t;
    }
    return best;
  }
}

/** Overlap of a RADIUS sphere at p with a solid; leaves the world-space normal in n. */
function push(s, p) {
  l.copy(p).sub(s.pos).applyQuaternion(s.inv);
  const h = s.half;
  if (s.round) {
    const r = Math.hypot(l.x, l.z), k = r > h.x ? h.x / r : 1;
    q.set(l.x * k, Math.max(-h.y, Math.min(h.y, l.y)), l.z * k);
    if (q.equals(l)) {
      const side = h.x - r, up = h.y - Math.abs(l.y);
      if (up < side || r < 1e-4) { n.set(0, Math.sign(l.y) || 1, 0); return done(s, up + RADIUS); }
      n.set(l.x / r, 0, l.z / r); return done(s, side + RADIUS);
    }
  } else {
    q.set(Math.max(-h.x, Math.min(h.x, l.x)), Math.max(-h.y, Math.min(h.y, l.y)), Math.max(-h.z, Math.min(h.z, l.z)));
    if (q.equals(l)) {
      const dx = h.x - Math.abs(l.x), dy = h.y - Math.abs(l.y), dz = h.z - Math.abs(l.z);
      if (dy <= dx && dy <= dz) { n.set(0, Math.sign(l.y) || 1, 0); return done(s, dy + RADIUS); }
      if (dx <= dz) { n.set(Math.sign(l.x) || 1, 0, 0); return done(s, dx + RADIUS); }
      n.set(0, 0, Math.sign(l.z) || 1); return done(s, dz + RADIUS);
    }
  }
  n.copy(l).sub(q);
  const d = n.length();
  if (d >= RADIUS) return 0;
  n.divideScalar(d);
  return done(s, RADIUS - d);
}
function done(s, depth) { n.applyQuaternion(s.quat); return depth; }

const ro = new Vector3(), rd = new Vector3();
/** Ray against the solid's box (cylinders use their bounding box, close enough for a camera). */
export function rayHit(s, o, dir) {
  ro.copy(o).sub(s.pos).applyQuaternion(s.inv);
  rd.copy(dir).applyQuaternion(s.inv);
  let t0 = 0, t1 = Infinity;
  for (const a of ['x', 'y', 'z']) {
    if (Math.abs(rd[a]) < 1e-7) { if (Math.abs(ro[a]) > s.half[a]) return null; continue; }
    let u = (-s.half[a] - ro[a]) / rd[a], v = (s.half[a] - ro[a]) / rd[a];
    if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v);
    if (t0 > t1) return null;
  }
  return t0;
}
const down = new Vector3(0, -1, 0), from = new Vector3();
function rayDown(s, x, y, z) {
  const t = rayHit(s, from.set(x, y, z), down);
  return t === null || t === 0 ? null : y - t;
}
