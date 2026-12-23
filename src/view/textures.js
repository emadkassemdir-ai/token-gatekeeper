/** The few surfaces that are drawn in code. */
import * as THREE from 'three';
import { rng } from '../sim/rng.js';

const cache = new Map();
function make(name, w, h, draw, repeat) {
  if (cache.has(name)) return cache.get(name);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h, rng(name.length * 97));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  cache.set(name, t); return t;
}
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };
export const checker = () => make('checker', 256, 64, (g, w, h) => { fill(g, w, h, '#fff'); g.fillStyle = '#17203d'; for (let y = 0; y < 2; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32); });
export const hazard = () => make('hazard', 256, 64, (g, w, h) => { fill(g, w, h, '#ffc928'); g.fillStyle = '#17203d'; for (let x = -64; x < w; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 96, 0); g.lineTo(x + 64, 0); g.fill(); } }, [2, 1]);
export const lava = () => make('lava', 256, 256, (g, w, h, r) => {
  fill(g, w, h, '#ff5a1c');
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = r.range(14, 42); for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.fillStyle = i % 3 ? 'rgba(255,196,40,.5)' : 'rgba(214,38,20,.5)'; g.beginPath(); g.ellipse(x + ox, y + oy, s, s * 0.62, i, 0, 7); g.fill(); } }
}, [1, 1]);
export const grass = () => make('grass', 256, 256, (g, w, h) => { fill(g, w, h, '#62d065'); g.fillStyle = '#58c55c'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128); }, [20, 20]);
export const paving = () => make('paving', 256, 256, (g, w, h) => { fill(g, w, h, '#a9b2c6'); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x * 3 + y * 5) % 4 ? '#c3cbdb' : '#b7c0d3'; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } }, [6, 6]);
export function label(text, { bg = '#17203d', ink = '#ffffff', size = 44 } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `${size}px "Lilita One", sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 40; cv.width = w; cv.height = size + 24;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, cv.height, 20); g.fill(); g.font = font; g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(text, 20, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(w / cv.height * 0.44, 0.44, 1); s.userData.own = true; return s;
}
