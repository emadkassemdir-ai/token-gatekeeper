/** An animated hero: model, held item, name tag and which clip to play. */
import * as THREE from 'three';
import { HEROES, hero, clip, prop } from './assets.js';
import { dispose } from './models.js';
import { label } from './textures.js';

/** Held items: [price, prop, hand]. */
export const GEAR = { Nothing: [0], Mug: [0, 'mug', 'r'], Sword: [50, 'sword', 'r'], Shield: [80, 'shield', 'l'], Axe: [110, 'axe', 'r'], Wand: [150, 'wand', 'r'], Spellbook: [200, 'spellbook', 'l'], Staff: [280, 'staff', 'r'] };
export { HEROES };
const EMOTE = { Cheer: ['Cheer', 2.2], Sit: ['Sit_Floor_Idle', 1e9], Spin: ['2H_Melee_Attack_Spinning', 1.6], Nap: ['Lie_Idle', 1e9] };
export const EMOTES = Object.keys(EMOTE);

export const defaultLook = () => ({ hero: 'knight', gear: 'Nothing' });
export function cleanLook(l) {
  l = l && typeof l === 'object' ? l : {};
  return { hero: Object.hasOwn(HEROES, l.hero) ? l.hero : 'knight', gear: Object.hasOwn(GEAR, l.gear) ? l.gear : 'Nothing' };
}
export const randomLook = (r) => ({ hero: r.pick(Object.keys(HEROES)), gear: r.pick(Object.keys(GEAR)) });

export class Doll {
  constructor(look, name) {
    this.root = new THREE.Group(); this.rig = new THREE.Group(); this.root.add(this.rig); this.dress(look);
    if (name) { const t = label(name); t.position.y = 2.25; this.root.add(t); }
  }
  dress(look) {
    this.look = look = cleanLook(look); if (this.fig) { this.mixer.stopAllAction(); dispose(this.fig); }
    this.fig = hero(look.hero); this.fig.scale.setScalar(0.74); this.rig.add(this.fig);
    this.mixer = new THREE.AnimationMixer(this.fig); this.now = null; this.emote = null; this.squash = 0; this.airy = 0;
    const [, item, hand] = GEAR[look.gear]; if (item) this.fig.getObjectByName(`handslot${hand}`)?.add(prop(item));
    this.go('Idle', 0);
  }
  go(name, fade = 0.14) {
    if (this.now?.name === name) return; const a = this.mixer.clipAction(clip(name)); a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    if (this.now && fade) a.crossFadeFrom(this.now.a, fade, false); else this.now?.a.stop(); this.now = { name, a };
  }
  play(name) { if (Object.hasOwn(EMOTE, name)) { this.emote = name; this.emoteT = 0; } }
  /** p: {x, y, z, yaw, speed, air} */
  update(dt, p) {
    this.root.position.set(p.x, p.y, p.z); this.rig.rotation.y = p.yaw;
    if (this.airy > 0.2 && !p.air) this.squash = Math.min(0.24, this.airy * 0.3);
    this.airy = p.air ? this.airy + dt : 0; this.squash *= Math.exp(-10 * dt);
    this.rig.scale.set(1 + this.squash * 0.5, 1 - this.squash, 1 + this.squash * 0.5);
    if (this.emote && (p.air || p.speed > 1 || (this.emoteT += dt) > EMOTE[this.emote][1])) this.emote = null;
    if (p.air) this.go('Jump_Idle', 0.08); else if (p.speed > 0.7) { this.go('Running_A', 0.1); this.now.a.setEffectiveTimeScale(Math.max(0.6, p.speed / 5.4)); } else this.go(this.emote ? EMOTE[this.emote][0] : 'Idle');
    this.mixer.update(dt);
  }
  remove() { this.mixer.stopAllAction(); dispose(this.root); }
}
