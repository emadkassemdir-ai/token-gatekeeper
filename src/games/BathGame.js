import { Stage } from './Stage.js';
import { bathLevel, waterAt } from '../levels/bath.js';
import { PathBot } from '../sim/bots.js';
import { rng } from '../sim/rng.js';
import { randomLook } from '../view/Doll.js';
import { sfx } from '../audio.js';

const NAMES = ['Biscuit', 'Tuppence', 'Dumpling', 'Pickle', 'Marrow', 'Crumpet', 'Thimble', 'Bramble', 'Noodle'];
export const botNames = (r, n) => { const pool = [...NAMES]; return Array.from({ length: n }, () => pool.splice(Math.floor(r() * pool.length), 1)[0]); };

/** Somebody left the taps on. Climb the toys and stay ahead of the water. */
export class BathGame extends Stage {
  constructor(app, { seed }) {
    super(app, bathLevel(seed)); this.high = 0; this.got = 0; this.out = false; this.dist = 10;
    const r = rng(seed + 7), of = new Map(this.world.solids.map((s) => [s.part, s])), path = this.level.path.map((i) => of.get(this.level.parts[i]));
    if (!app.room) botNames(r, 3).forEach((name, i) => {
      const a = this.addActor(name, randomLook(r), [0, 0, 1.6][i]); a.body.pos.z += [-1.7, 1.7, 0][i]; a.body.speed = r.range(5.6, 6.6);
      a.bot = new PathBot(this.world, a.body, path); a.bot.wait = 1 + i * 0.7; a.slack = r.range(0.25, 0.7); a.step = 0;
    });
    this.rand = r;
  }
  onStep(dt) {
    for (const a of this.actors) {
      if (a.body.frozen) continue;
      a.bot.think(dt);
      if (a.bot.i !== a.step) { a.step = a.bot.i; if (this.rand() < 0.7) a.bot.wait = this.rand() * a.slack; }
    }
  }
  update(dt, playing) {
    super.update(dt, playing);
    const y = waterAt(this.world.t), b = this.body; this.scenery.water.position.y = y;
    for (const a of this.actors) if (!a.body.frozen && a.body.pos.y < y - 0.7) { a.body.frozen = true; a.doll.root.visible = false; this.puff(a.body.pos, '#dff6ff', 12); if (!this.out) this.app.toast(`${a.name} is in the bath`); }
    if (this.out) return;
    if (b.grounded) this.high = Math.max(this.high, b.pos.y);
    for (const t of this.world.touching(b)) if (t.kind === 'button') { t.taken = true; this.got++; sfx('button'); this.puff(t.pos, '#ffcf4d', 6); } else if (t.kind === 'bell') { t.rung = true; sfx('bell'); this.end(true); return; }
    this.app.hud(`${Math.floor(this.high)} m up`, this.world.t < 4 ? 'The taps are on. Climb!' : `Water ${Math.max(0, Math.ceil(b.pos.y - y))} m below`);
    if (b.pos.y < y - 0.7) this.end(false);
  }
  end(top) {
    this.out = true; const { app } = this, h = Math.floor(this.high), best = app.store.bath, prize = Math.floor(h / 3) + this.got * 2 + (top ? 100 : 0);
    if (!top) { sfx('jam'); this.puff(this.body.pos, '#dff6ff', 16); this.body.frozen = true; this.doll.root.visible = false; const l = this.actors.find((a) => !a.body.frozen); if (l) this.watching = l.body; } else this.doll.play('Dance');
    if (h > best) app.store.bath = h;
    app.room?.say({ k: 'ev', e: 'bath', v: h }); app.award(prize);
    setTimeout(() => app.game === this && app.results(top ? 'You beat the bath!' : 'Splash!', [`You climbed ${h} metres.`, h > best ? 'That is your highest yet.' : `Your best is ${best} metres.`], prize), 900);
  }
}
