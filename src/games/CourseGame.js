import { Stage } from './Stage.js';
import { sfx } from '../audio.js';
import { clock } from '../ui/dom.js';

/** Obstacle courses: the three built-in ones and anything from the Workshop. */
export class CourseGame extends Stage {
  constructor(app, level, { index = -1, custom = false, back } = {}) {
    super(app, level); Object.assign(this, { index, custom, back });
    this.clock = 0; this.got = 0; this.falls = 0; this.done = false; this.going = false;
    this.total = this.world.triggers.filter((t) => t.kind === 'button').length;
    this.hasBell = this.world.triggers.some((t) => t.kind === 'bell');
  }
  onEvent(e) {
    if (e !== 'jam' && e !== 'fall') return;
    sfx(e); this.puff(this.body.pos, e === 'jam' ? '#c3123b' : '#fff4df'); this.falls++;
    this.body.respawn(); this.puff(this.body.pos);
  }
  update(dt, playing) {
    super.update(dt, playing);
    const b = this.body;
    if (!this.going && Math.hypot(b.move.x, b.move.z) > 0.1) this.going = true;
    if (this.going && !this.done) this.clock += dt;
    for (const t of this.world.touching(b)) {
      if (t.kind === 'button') { t.taken = true; this.got++; sfx('button'); this.puff(t.pos, '#ffcf4d', 6); }
      else if (t.kind === 'flag' && !t.raised && b.grounded && !b.ground?.moving) { t.raised = true; b.spawn.copy(b.pos); b.spawnYaw = b.yaw; sfx('flag'); this.app.toast('Checkpoint'); }
      else if (t.kind === 'bell' && !this.done) { t.rung = true; this.finish(); }
    }
    this.app.hud(clock(this.clock), this.total ? `${this.got} of ${this.total} buttons` : this.hasBell ? 'Ring the bell to finish' : 'Have a wander');
  }
  finish() {
    this.done = true; sfx('bell'); this.puff(this.body.pos, '#ffcf4d', 16); this.doll.play('Dance');
    const { app } = this, time = Math.round(this.clock * 10) / 10, lines = [`${clock(time)} with ${this.falls === 1 ? '1 fall' : `${this.falls} falls`}`];
    let title = 'You rang the bell!', prize = this.custom ? 0 : this.got * 2;
    app.room?.say({ k: 'ev', e: 'finish', v: time });
    if (this.index >= 0) {
      const [g, s, z] = this.level.medal, medal = time <= g ? 'Gold' : time <= s ? 'Silver' : time <= z ? 'Bronze' : null, best = app.store.best[this.index];
      if (medal) title = `${medal} medal!`;
      lines.push(medal === 'Gold' ? 'That is the top medal.' : `${medal ? (medal === 'Silver' ? 'Gold' : 'Silver') : 'Bronze'} needs ${clock(medal ? (medal === 'Silver' ? g : s) : z)}.`);
      if (!best) prize += 25;
      if (!best || time < best) { app.store.best[this.index] = time; if (best) lines.push(`New best, down from ${clock(best)}.`); }
      else lines.push(`Your best is ${clock(best)}.`);
    }
    app.award(prize); setTimeout(() => app.game === this && app.results(title, lines, prize), 1300);
  }
}
