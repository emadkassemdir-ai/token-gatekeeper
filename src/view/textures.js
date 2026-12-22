/** Every surface is drawn in code at load, so there are no image files to download. */
import * as THREE from 'three';
import { rng } from '../sim/rng.js';

const cache = new Map();
function make(name, w, h, draw, repeat) {
  if (cache.has(name)) return cache.get(name);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h, rng(name.length * 97));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  cache.set(name, t);
  return t;
}
const fill = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };

function grain(g, w, h, r, lines, dark) {
  for (let i = 0; i < lines; i++) {
    const y = r() * h, amp = r.range(1, 5), f = r.range(0.5, 2), o = r() * 6;
    g.strokeStyle = `rgba(${dark},${r.range(0.04, 0.16)})`; g.lineWidth = r.range(0.6, 2.4);
    g.beginPath();
    for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * Math.PI * 2 * Math.ceil(f) + o) * amp);
    g.stroke();
  }
}
/** Painted wood: nearly white, so a material colour tints it. */
export const paint = () => make('paint', 256, 256, (g, w, h, r) => { fill(g, w, h, '#fffdf8'); grain(g, w, h, r, 46, '90,60,40'); });
export const wood = () => make('wood', 256, 256, (g, w, h, r) => { fill(g, w, h, '#e3b77e'); grain(g, w, h, r, 80, '110,60,20'); });
export const pages = () => make('pages', 64, 64, (g, w, h, r) => {
  fill(g, w, h, '#f7efdc');
  for (let y = 0; y < h; y += 3) { g.fillStyle = `rgba(130,105,70,${r.range(0.12, 0.4)})`; g.fillRect(0, y, w, 1); }
});
export const thread = () => make('thread', 128, 64, (g, w, h) => {
  fill(g, w, h, '#ffffff');
  for (let y = 0; y < h; y += 8) { g.fillStyle = 'rgba(60,20,40,.2)'; g.fillRect(0, y + 5, w, 3); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, y + 1, w, 2); }
});
export const cracker = () => make('cracker', 128, 128, (g, w, h, r) => {
  fill(g, w, h, '#e8b765');
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(150,85,25,${r.range(0.05, 0.25)})`; g.beginPath(); g.arc(r() * w, r() * h, r.range(1, 4), 0, 7); g.fill(); }
  g.fillStyle = '#9c6428';
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { g.beginPath(); g.arc(26 + x * 38, 26 + y * 38, 4.5, 0, 7); g.fill(); }
});
export const boards = (tone = '#c98d55') => make('boards' + tone, 512, 512, (g, w, h, r) => {
  fill(g, w, h, tone); grain(g, w, h, r, 150, '80,40,15');
  for (let i = 0; i < 4; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '255,225,180' : '80,40,20'},${r.range(0.03, 0.1)})`; g.fillRect(0, i * 128, w, 128);
    g.fillStyle = 'rgba(50,22,8,.6)'; g.fillRect(0, i * 128, w, 4); g.fillRect(r() * w, i * 128, 4, 128);
  }
}, [9, 9]);
export const wallpaper = (a, b) => make('wall' + a + b, 128, 128, (g, w, h) => {
  fill(g, w, h, a); g.fillStyle = b; g.fillRect(0, 0, 40, h);
  for (const [x, y] of [[84, 32], [84, 96]]) for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(x + Math.cos(i * 1.257) * 9, y + Math.sin(i * 1.257) * 9, 6, 6, 0, 0, 7); g.fill(); }
}, [18, 7]);
export const gingham = () => make('gingham', 128, 128, (g, w, h) => {
  fill(g, w, h, '#fbf4e6'); g.fillStyle = 'rgba(229,72,45,.5)'; g.fillRect(0, 0, 64, h); g.fillRect(0, 0, w, 64);
}, [22, 22]);
export const tiles = (a, line) => make('tiles' + a, 128, 128, (g, w, h) => {
  fill(g, w, h, line); g.fillStyle = a; g.beginPath(); g.roundRect(3, 3, 122, 122, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(10, 10, 108, 26, 8); g.fill();
}, [20, 10]);
export const mat = () => make('mat', 512, 512, (g, w, h) => {
  fill(g, w, h, '#2b7a6c');
  for (let i = 0; i <= 10; i++) {
    const x = i * 51.2; g.fillStyle = i % 5 ? 'rgba(255,255,255,.17)' : 'rgba(255,236,170,.62)'; const t = i % 5 ? 2 : 4;
    g.fillRect(x - t / 2, 0, t, h); g.fillRect(0, x - t / 2, w, t);
  }
}, [16, 16]);
export const rug = () => make('rug', 512, 512, (g, w) => {
  ['#7a4a8c', '#f6ecd9', '#e5482d', '#ffcf4d', '#1f7a6b', '#f6ecd9', '#f08a9b'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - i * 34, 0, 7); g.fill(); });
});

/* Faces are painted on a clear square that wraps the front of the head. */
const FACES = {
  Cheery(g) { eyes(g, 9); smile(g, 128, 150, 34, 0.15, 0.85); cheeks(g); },
  Sleepy(g) { g.lineWidth = 8; for (const x of [84, 172]) { g.beginPath(); g.arc(x, 104, 18, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke(); } smile(g, 128, 156, 16, 0.1, 0.9); cheeks(g); },
  Gobsmacked(g) { eyes(g, 14); g.beginPath(); g.ellipse(128, 172, 15, 21, 0, 0, 7); g.fill(); },
  Cheeky(g) { g.beginPath(); g.arc(84, 104, 11, 0, 7); g.fill(); g.lineWidth = 8; g.beginPath(); g.moveTo(154, 106); g.lineTo(190, 100); g.stroke(); smile(g, 136, 146, 34, 0.05, 0.75); g.fillStyle = '#e5482d'; g.beginPath(); g.ellipse(154, 180, 11, 14, -0.4, 0, 7); g.fill(); },
  Grumpy(g) { eyes(g, 9); g.lineWidth = 9; g.beginPath(); g.moveTo(62, 74); g.lineTo(104, 90); g.moveTo(194, 74); g.lineTo(152, 90); g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(128, 196, 28, 1.2 * Math.PI, 1.8 * Math.PI); g.stroke(); },
  Dapper(g) { eyes(g, 9); g.lineWidth = 5; g.beginPath(); g.arc(172, 104, 26, 0, 7); g.stroke(); g.beginPath(); g.moveTo(128, 152); g.bezierCurveTo(108, 138, 76, 146, 68, 168); g.bezierCurveTo(92, 176, 118, 172, 128, 160); g.bezierCurveTo(138, 172, 164, 176, 188, 168); g.bezierCurveTo(180, 146, 148, 138, 128, 152); g.fill(); }
};
const INK = '#33211a';
function eyes(g, r) { for (const x of [84, 172]) { g.fillStyle = INK; g.beginPath(); g.ellipse(x, 104, r, r * 1.35, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.3, 104 - r * 0.5, r * 0.34, 0, 7); g.fill(); } g.fillStyle = INK; }
function smile(g, x, y, r, a, b) { g.lineWidth = 8; g.beginPath(); g.arc(x, y, r, a * Math.PI, b * Math.PI); g.stroke(); }
function cheeks(g) { g.fillStyle = 'rgba(229,72,45,.34)'; for (const x of [52, 204]) { g.beginPath(); g.arc(x, 142, 18, 0, 7); g.fill(); } g.fillStyle = INK; }
export const FACE_NAMES = Object.keys(FACES);
export const face = (name) => make('face' + name, 256, 256, (g) => { g.strokeStyle = g.fillStyle = INK; g.lineCap = 'round'; FACES[name](g); });

export const PATTERN_NAMES = ['Plain', 'Stripes', 'Spots', 'Dungarees', 'Hearts'];
export const outfit = (pattern, a, b) => make(`fit${pattern}${a}${b}`, 512, 256, (g, w, h, r) => {
  fill(g, w, h, a); g.fillStyle = b;
  if (pattern === 'Stripes') for (let y = 20; y < h; y += 52) g.fillRect(0, y, w, 26);
  if (pattern === 'Spots') for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) { g.beginPath(); g.arc(x * 64 + (y % 2) * 32, 26 + y * 52, 13, 0, 7); g.fill(); }
  if (pattern === 'Hearts') for (let y = 0; y < 4; y++) for (let x = 0; x < 9; x++) {
    const X = x * 64 + (y % 2) * 32, Y = 34 + y * 62; g.beginPath(); g.moveTo(X, Y + 16); g.bezierCurveTo(X - 28, Y - 4, X - 12, Y - 24, X, Y - 6); g.bezierCurveTo(X + 12, Y - 24, X + 28, Y - 4, X, Y + 16); g.fill();
  }
  if (pattern === 'Dungarees') {
    g.fillRect(0, 130, w, 126); for (const x of [128, 384]) { g.fillRect(x - 58, 76, 116, 70); g.fillRect(x - 58, 0, 18, 90); g.fillRect(x + 40, 0, 18, 90); }
    g.fillStyle = '#ffcf4d'; for (const x of [77, 179, 333, 435]) { g.beginPath(); g.arc(x, 90, 8, 0, 7); g.fill(); }
  }
  grain(g, w, h, r, 40, '60,30,20');
});

export function label(text, { bg = '#33211a', ink = '#fff8ea', size = 44 } = {}) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), font = `700 ${size}px "Figtree Variable", sans-serif`;
  g.font = font; const w = Math.ceil(g.measureText(text).width) + 40; cv.width = w; cv.height = size + 26;
  g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, cv.height, 18); g.fill();
  g.font = font; g.fillStyle = ink; g.textBaseline = 'middle'; g.fillText(text, 20, cv.height / 2 + 2);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(w / cv.height * 0.42, 0.42, 1);
  s.userData.own = true;
  return s;
}
