import { Vector3 } from 'three';
import { GRAVITY, JUMP, SPEED } from './world.js';

const v = new Vector3();

/** Walks a list of solids in order, jumping the gaps. Also proves in the tests that a course can be finished. */
export class PathBot {
  constructor(world, body, path, skill = 1) {
    this.world = world; this.body = body; this.path = path; this.skill = skill;
    this.i = 0; this.wait = 0; this.stuck = 0;
  }
  think(dt) {
    const b = this.body, { path } = this;
    const on = b.ground ? path.indexOf(b.ground) : -1;
    if (on >= 0) this.i = on;
    else if (b.grounded && b.ground?.spin) { /* riding something odd: keep the current goal */ }
    const goal = path[Math.min(this.i + 1, path.length - 1)];
    const last = this.i >= path.length - 1;
    let dx = goal.pos.x - b.pos.x, dz = goal.pos.z - b.pos.z;
    const centre = Math.hypot(dx, dz);
    if (last && centre < 0.4) { b.move.x = b.move.z = 0; return; }
    if (goal.off || (this.wait -= dt) > 0) { b.move.x = b.move.z = 0; b.releaseJump(); return; }
    dx /= centre || 1; dz /= centre || 1;

    if (!b.grounded) {
      // In the air: steer for the middle, easing off so we don't overshoot.
      const k = Math.min(1, centre / 1.4);
      b.move.x = dx * k; b.move.z = dz * k;
      return;
    }
    b.move.x = dx; b.move.z = dz; b.releaseJump();

    // Hop a spinner that is about to sweep through us.
    for (const s of this.world.solids) {
      if (s.kind !== 'spinner' || Math.abs(s.pos.y - b.pos.y - 0.4) > 1) continue;
      const rx = b.pos.x - s.pos.x, rz = b.pos.z - s.pos.z, r = Math.hypot(rx, rz);
      if (r > s.half.z + 0.6 || r < 0.6) continue;
      const beam = 2 * Math.atan2(s.quat.y, s.quat.w), me = Math.atan2(rx, rz);
      let gap = ((me - beam) * Math.sign(s.spin)) % Math.PI; if (gap < 0) gap += Math.PI;
      if (gap / Math.abs(s.spin) < 0.24) { b.pressJump(); return; }
    }

    const ahead = this.world.groundBelow(b.pos.x + dx * 0.75, b.pos.y, b.pos.z + dz * 0.75);
    const rise = goal.top - b.pos.y;
    const slow = Math.hypot(b.vel.x, b.vel.z) < 1.5;
    this.stuck = slow ? this.stuck + dt : 0;
    if (ahead !== null && !(rise > 0.25 && this.edge(goal, b) < 1.6) && this.stuck < 0.5) return;
    if (ahead !== null && this.stuck >= 0.5) { this.stuck = 0; b.pressJump(); return; }

    // At the lip: go only if the jump will reach.
    const air = this.airtime(rise);
    if (air && this.edge(goal, b, air) < air * SPEED * 0.94) b.pressJump();
    else this.shuffle(goal, b);
  }
  /** Too far from here: walk to the spot on our own platform that is closest to the goal. */
  shuffle(goal, b) {
    b.move.x = b.move.z = 0;
    const g = b.ground; if (!g || g.spin) return;
    v.copy(goal.pos).sub(g.pos).applyQuaternion(g.inv);
    const mx = Math.max(0, g.half.x - 0.35), mz = Math.max(0, g.half.z - 0.35);
    v.set(Math.max(-mx, Math.min(mx, v.x)), 0, Math.max(-mz, Math.min(mz, v.z))).applyQuaternion(g.quat).add(g.pos);
    const dx = v.x - b.pos.x, dz = v.z - b.pos.z, d = Math.hypot(dx, dz);
    if (d > 0.15) { b.move.x = dx / d * Math.min(1, d); b.move.z = dz / d * Math.min(1, d); }
  }
  airtime(rise) {
    const d = JUMP * JUMP - 2 * GRAVITY * (rise - 0.1);
    return d < 0 ? 0 : (JUMP + Math.sqrt(d)) / GRAVITY;
  }
  /** Gap from the body to the near edge of the goal, predicting where it will be. */
  edge(goal, b, lead = 0) {
    const x = goal.pos.x + goal.vel.x * lead * 0.6 - b.pos.x, z = goal.pos.z + goal.vel.z * lead * 0.6 - b.pos.z;
    const d = Math.hypot(x, z) || 1;
    const yaw = (goal.part.y || 0) * Math.PI / 180;
    const ux = Math.abs((x * Math.cos(yaw) - z * Math.sin(yaw)) / d), uz = Math.abs((x * Math.sin(yaw) + z * Math.cos(yaw)) / d);
    const reach = Math.min(ux > 1e-3 ? goal.half.x / ux : 1e9, uz > 1e-3 ? goal.half.z / uz : 1e9);
    return d - reach;
  }
}

/** Bomb tag brain: chase when holding the bomb, run when not. */
export class TagBot {
  constructor(id, body, rand) { this.id = id; this.body = body; this.rand = rand; this.turn = 0; this.stuck = 0; this.drift = rand.range(-1, 1); this.nextDrift = 0; }
  think(dt, holder, players, limit) {
    const b = this.body;
    if ((this.nextDrift -= dt) < 0) { this.drift = this.rand.range(-1, 1); this.nextDrift = this.rand.range(0.5, 1.6); }
    let dx = 0, dz = 0;
    if (holder?.id === this.id) {
      let best = null, bd = 1e9;
      for (const p of players) {
        if (p.id === this.id || p.out || p.safe > 0) continue;
        const d = p.pos.distanceTo(b.pos);
        if (d < bd) { bd = d; best = p; }
      }
      if (best) { dx = best.pos.x - b.pos.x; dz = best.pos.z - b.pos.z; if (best.pos.y > b.pos.y + 1 && bd < 4 && b.grounded) b.pressJump(); }
    } else if (holder) {
      dx = b.pos.x - holder.pos.x; dz = b.pos.z - holder.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d > 13) { dx = this.drift; dz = Math.cos(this.drift * 5); }
      else { dx = dx / d + this.drift * 0.5; dz = dz / d - this.drift * 0.5; }
      // Curl round before reaching the wall instead of getting cornered.
      const r = Math.hypot(b.pos.x, b.pos.z), k = Math.max(0, r / limit - 0.6) * 4;
      dx -= (b.pos.x / (r || 1)) * k; dz -= (b.pos.z / (r || 1)) * k;
    }
    const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    this.stuck = Math.hypot(b.vel.x, b.vel.z) < 2 ? this.stuck + dt : 0;
    if (this.stuck > 0.25) { this.turn = (this.rand() < 0.5 ? -1 : 1) * 1.3; this.turnFor = 0.5; this.stuck = 0; b.pressJump(); }
    if ((this.turnFor -= dt) > 0) { const s = Math.sin(this.turn), c = Math.cos(this.turn); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; }
    b.move.x = dx; b.move.z = dz;
    if (b.air > 0.45) b.releaseJump();
  }
}
