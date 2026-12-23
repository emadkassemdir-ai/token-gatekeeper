import * as THREE from 'three';
import { Stage } from './Stage.js';
import { arenaLevel, ARENA } from '../levels/arena.js';
import { TagBot } from '../sim/bots.js';
import { SPEED } from '../sim/world.js';
import { rng } from '../sim/rng.js';
import { mesh, ball, cyl, mat, steel, painted } from '../view/models.js';
import { sfx } from '../audio.js';
import { cleanState } from '../net/Room.js';

const ROUND = 20, SEATS = 6;

/**
 * Bomb tag. Whoever holds the bomb when it goes off is out; last one standing
 * wins. In a room the host decides every tag and drives the bots.
 */
export class TagGame extends Stage {
  constructor(app, { seed, cast }) {
    super(app, arenaLevel()); this.boss = !app.room || app.room.host; this.rand = rng(seed); this.me = app.room?.id || 'me';
    this.left = ROUND + 3; this.warm = 3; this.holder = null; this.over = false; this.beat = 0; this.place = 0;
    this.players = [{ id: this.me, name: 'You', body: this.body }];
    for (const c of cast) { const a = this.addActor(c.name, c.look); a.puppet = !this.boss; if (a.puppet) a.body.frozen = true; this.players.push({ id: c.id, name: c.name, actor: a, body: a.body, bot: new TagBot(c.id, a.body, this.rand) }); }
    for (const o of this.others.values()) this.players.push({ id: o.id, name: o.name, other: o });
    this.players.sort((a, b) => (a.id < b.id ? -1 : 1)).forEach((p, i, all) => {
      p.safe = 0; p.out = false; const t = i / all.length * Math.PI * 2;
      if (p.body) { p.body.pos.set(Math.sin(t) * 9, 0.1, Math.cos(t) * 9); p.body.spawn.copy(p.body.pos); p.body.yaw = t + Math.PI; }
      Object.defineProperty(p, 'pos', { get: () => (p.other ? p.other.pos : p.body.pos) });
    });
    this.yaw = this.body.yaw + Math.PI;
    this.blob = new THREE.Group(); this.spark = mesh(ball(0.13), new THREE.MeshBasicMaterial({ color: '#ffd23d' }), 0.3, 0.62, 0); this.spark.castShadow = false;
    const fuse = mesh(cyl(0.05, 0.05, 0.34, 8), painted(1), 0.2, 0.46, 0); fuse.rotation.z = -0.6; this.blob.add(mesh(ball(0.42), mat('bomb', () => ({ color: '#232a45', roughness: 0.3 }))), mesh(cyl(0.15, 0.17, 0.14), steel(), 0.06, 0.4, 0), fuse, this.spark);
    this.scene.add(this.blob); this.blob.visible = false;
  }
  static seats(room) { return Math.max(0, SEATS - 1 - (room?.people.size || 0)); }
  alive() { return this.players.filter((p) => !p.out); }
  onEvent(e) { if (e === 'fall' || e === 'lava') this.body.respawn(); }
  onActorEvent(a, e) { if (e === 'fall') a.body.respawn(); }
  onStep(dt) {
    for (const p of this.players) if (p.body && !p.actor?.puppet) { const { pos } = p.body, d = Math.hypot(pos.x, pos.z); if (d > 20) { pos.x *= 20 / d; pos.z *= 20 / d; } }
    if (!this.boss || this.over) return;
    for (const p of this.players) if (p.bot && !p.out) { if (this.warm > 0) { p.body.move.x = p.body.move.z = 0; } else p.bot.think(dt, this.holder, this.players, ARENA); }
  }
  dropOther(id) { super.dropOther(id); const p = this.players.find((q) => q.id === id); if (p) { this.players.splice(this.players.indexOf(p), 1); if (this.holder === p) this.holder = null; } }
  addOther(p) { super.addOther(p); if (this.players) this.players.push({ id: p.id, name: p.name, other: this.others.get(p.id), out: true, safe: 0, pos: this.others.get(p.id).pos }); }

  update(dt, playing) {
    super.update(dt, playing && this.warm <= 0);
    if (this.boss && !this.over) this.referee(dt); else if (!this.over) { this.left -= dt; this.warm -= dt; }
    for (const p of this.players) { if (p.body && !p.actor?.puppet) p.body.speed = SPEED * (p === this.holder ? 1.13 : p.bot ? 0.93 : 1); if (p.actor?.puppet) this.glide(p.actor, dt); }
    const h = this.holder; this.blob.visible = !!h && !h.out;
    if (h) { this.blob.position.copy(h.pos); this.blob.position.y += 2.05 + Math.sin(this.time * 6) * 0.06; this.blob.scale.setScalar(1 + Math.max(0, 5 - this.left) * 0.09 * (1 + Math.sin(this.time * 16) * 0.3)); }
    this.spark.scale.setScalar(0.8 + Math.sin(this.time * 31) * 0.45);
    if (this.over) return;
    const s = Math.ceil(Math.max(0, this.left)); if (s <= 5 && s !== this.ticked && this.warm <= 0) { this.ticked = s; sfx('tick'); }
    const me = this.players.find((p) => p.id === this.me);
    this.app.hud(this.warm > 0 ? `Starting in ${Math.ceil(this.warm)}` : `${s} s`, this.warm > 0 ? 'Keep away from the bomb' : me?.out ? `${this.alive().length} left` : h === me ? 'You have the bomb! Tag someone' : `${h?.name || 'Nobody'} has the bomb, ${this.alive().length} left`, h === me && !me?.out);
  }
  glide(a, dt) {
    const s = a.net; if (!s) { a.doll.update(dt, { x: a.body.pos.x, y: a.body.pos.y, z: a.body.pos.z, yaw: 0, speed: 0, air: false }); return; }
    const k = 1 - Math.exp(-14 * dt); a.body.pos.x += (s[0] - a.body.pos.x) * k; a.body.pos.y += (s[1] - a.body.pos.y) * k; a.body.pos.z += (s[2] - a.body.pos.z) * k;
    a.doll.update(dt, { x: a.body.pos.x, y: a.body.pos.y, z: a.body.pos.z, yaw: s[3], speed: s[4], air: !!s[5] });
  }
  referee(dt) {
    this.warm -= dt; this.left -= dt; for (const p of this.players) p.safe -= dt;
    if (this.warm <= 0) {
      if (!this.holder) { this.holder = this.rand.pick(this.alive()); this.left = Math.max(this.left, 8); this.splat(this.holder); }
      const h = this.holder;
      for (const p of this.alive()) if (p !== h && p.safe <= 0 && (h.wait || 0) <= this.time && Math.hypot(p.pos.x - h.pos.x, p.pos.z - h.pos.z) < 1.25 && Math.abs(p.pos.y - h.pos.y) < 1.5) {
        h.safe = 1.6; p.wait = this.time + 0.7; this.holder = p; this.splat(p); break;
      }
      if (this.left <= 0) {
        const out = this.holder; this.holder = null; this.knockOut(out); const rest = this.alive(); this.left = ROUND - 2;
        if (rest.length === 1) this.finish(rest[0]);
      }
    }
    if (this.app.room && (this.beat -= dt) < 0) { this.beat = 1 / 12; this.app.room.send(this.snapshot()); }
  }
  snapshot() {
    const r = (x) => Math.round(x * 100) / 100;
    return { k: 'tag', h: this.holder?.id || '', l: r(this.left), w: r(this.warm), o: this.players.filter((p) => p.out).map((p) => p.id), win: this.winner?.id || '',
      b: this.players.filter((p) => p.bot).map((p) => [p.id, [r(p.pos.x), r(p.pos.y), r(p.pos.z), r(p.body.yaw), r(Math.hypot(p.body.vel.x, p.body.vel.z)), p.body.air > 0.1 ? 1 : 0]]) };
  }
  /** Guest side: adopt whatever the host says. */
  onTag(m) {
    const find = (id) => this.players.find((p) => p.id === id);
    if (Number.isFinite(m.l)) this.left = m.l; if (Number.isFinite(m.w)) this.warm = m.w;
    for (const [id, s] of Array.isArray(m.b) ? m.b : []) { const p = find(id), ok = cleanState(s); if (p?.actor && ok) p.actor.net = ok; }
    for (const id of Array.isArray(m.o) ? m.o : []) { const p = find(id); if (p && !p.out) this.knockOut(p); }
    const h = find(m.h) || null; if (h && h !== this.holder) this.splat(h); this.holder = h;
    if (m.win && !this.over) { const w = find(m.win); if (w) this.finish(w); }
  }
  splat(p) { this.puff(p.pos, '#ff7a2a', 10); if (p.id === this.me || this.holder?.id === this.me || p.pos.distanceTo(this.body.pos) < 8) sfx('pass'); }
  knockOut(p) {
    p.out = true; this.puff(p.pos, '#ff7a2a', 16); sfx('boom');
    if (p.actor) { p.body.frozen = true; p.actor.doll.root.visible = false; } if (p.other) p.other.doll.root.visible = false;
    if (p.id === this.me) { this.place = this.alive().length + 1; this.body.frozen = true; this.doll.root.visible = false; const w = this.alive()[0]; if (w) this.watching = w; this.app.toast(`You came ${ordinal(this.place)}`); }
    else this.app.toast(`${p.name} is out`);
    if (this.watching?.out) this.watching = this.alive()[0];
    if (this.boss && !this.app.room && p.id === this.me) this.finish(null);
  }
  finish(w) {
    if (this.over) return;
    this.over = true; this.winner = w; if (this.boss && this.app.room) this.app.room.send(this.snapshot());
    const { app } = this, won = w?.id === this.me, prize = won ? 40 : [0, 0, 20, 12, 6, 3, 0][this.place] || 0;
    if (won) { app.store.tagWins++; this.doll.play('Cheer'); sfx('win'); } app.award(prize);
    setTimeout(() => app.game === this && app.results(won ? 'Last one standing!' : 'Kaboom!', [won ? 'Nobody could pin the bomb on you.' : `You came ${ordinal(this.place || this.players.length)} of ${this.players.length}.`, `Wins so far: ${app.store.tagWins}`], prize), 1200);
  }
}
const ordinal = (n) => ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'][n] || `${n}th`;
