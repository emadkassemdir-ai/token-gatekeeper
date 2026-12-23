/** Kenney's CC0 recordings where the browser can play them, synthesised sounds for the rest, and a tune that makes itself up as it goes. */
import { store } from './store.js';

let ac = null, out = null, tune = null;
const wake = () => {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); out = ac.createGain(); out.gain.value = 0.5; out.connect(ac.destination); music(); samples();
};
for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, wake);

function tone(f0, f1, len, vol, type = 'sine', at = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function knock(f, vol) {
  const t = ac.currentTime, len = 0.07, b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 5; g.gain.value = vol; s.connect(q).connect(g).connect(out); s.start(t);
}
const FX = {
  jump: () => tone(260, 520, 0.14, 0.16, 'triangle'), land: () => knock(420, 1.1), step: () => knock(700, 0.35),
  bounce: () => tone(170, 640, 0.32, 0.25), crack: () => knock(1900, 1.4), knock: () => { knock(300, 2); tone(200, 90, 0.2, 0.2, 'triangle'); },
  lava: () => { tone(300, 70, 0.32, 0.25, 'sawtooth'); knock(240, 1.4); }, pass: () => { tone(880, 440, 0.12, 0.2, 'square'); knock(900, 1.2); }, boom: () => { tone(160, 34, 0.7, 0.6, 'triangle'); knock(140, 5); knock(420, 3); }, fall: () => tone(700, 110, 0.45, 0.16, 'triangle'),
  coin: () => { tone(1180, 1180, 0.12, 0.14); tone(1760, 1760, 0.22, 0.14, 'sine', 0.06); },
  flag: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.25, 0.14, 'triangle', i * 0.08)),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.32, 0.18, 'triangle', i * 0.1)),
  gong: () => { for (const [m, v] of [[1, 0.3], [2.4, 0.14], [4.1, 0.07]]) tone(620 * m, 615 * m, 1.8, v); },
  tick: () => knock(1500, 0.7), click: () => knock(900, 0.8), lose: () => [392, 330, 262].forEach((f, i) => tone(f, f * 0.98, 0.3, 0.16, 'triangle', i * 0.16)),
  buy: () => { knock(500, 1); [440, 660, 880].forEach((f, i) => tone(f, f, 0.2, 0.13, 'triangle', i * 0.07)); }
};
const FILES = { jump: 'jump', land: 'land', fall: 'fall', coin: 'coin', crack: 'break' }, clips = {};
async function samples() {
  for (const [k, f] of Object.entries(FILES)) try { clips[k] = await ac.decodeAudioData(await (await fetch(`./sounds/${f}.ogg`)).arrayBuffer()); } catch { /* the synth version plays instead */ }
}
export function sfx(name) {
  if (!ac || !store.sound) return; if (!clips[name]) { FX[name]?.(); return; }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = clips[name]; g.gain.value = 0.55; s.playbackRate.value = 0.95 + Math.random() * 0.1; s.connect(g).connect(out); s.start();
}

/** Random walk over a pentatonic scale, bar by bar. */
function music() {
  clearInterval(tune); let beat = 0, at = 5;
  const scale = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880], bass = [131, 98, 110, 147];
  tune = setInterval(() => {
    if (!store.music || ac.state !== 'running' || document.hidden) return;
    if (beat % 8 === 0) tone(bass[(beat / 8) % 4], bass[(beat / 8) % 4], 1.1, 0.05, 'triangle');
    if (Math.random() < (beat % 2 ? 0.3 : 0.72)) { at = Math.max(0, Math.min(9, at + Math.round(Math.random() * 4 - 2))); tone(scale[at] * 2, scale[at] * 2, 0.7, 0.028); }
    beat = (beat + 1) % 32;
  }, 230);
}
