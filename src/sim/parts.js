/**
 * Every level, built in or player made, is plain data: a list of parts.
 *
 *   k  kind (see KINDS)          p  centre [x, y, z]
 *   s  size [w, h, d]            y  yaw in degrees
 *   x  pitch in degrees          c  colour index into PALETTE
 *   m  slide {a: axis, d: reach, T: seconds per cycle, o: phase 0..1}
 *   w  spin in radians per second
 */
export const PALETTE = [
  ['Tomato', '#e5482d'], ['Tangerine', '#f58a1f'], ['Butter', '#ffcf4d'], ['Leaf', '#5fa845'],
  ['Bottle', '#1f7a6b'], ['Sky', '#62b6d9'], ['Plum', '#7a4a8c'], ['Rose', '#f08a9b'],
  ['Milk', '#f6ecd9'], ['Walnut', '#8a5a3a']
];

export const KINDS = {
  block:   { name: 'Block',       size: [4, 1, 4],      solid: true, c: 5 },
  book:    { name: 'Book',        size: [4, 0.8, 3],    solid: true, c: 0 },
  pencil:  { name: 'Pencil',      size: [0.8, 0.8, 8],  solid: true, c: 2 },
  spool:   { name: 'Cotton reel', size: [3, 2, 3],      solid: true, round: true, c: 7 },
  ramp:    { name: 'Ramp',        size: [3, 0.4, 6],    solid: true, c: 3, x: -22 },
  cushion: { name: 'Cushion',     size: [3, 1, 3],      solid: true, c: 6, note: 'Bounces you high' },
  cracker: { name: 'Cracker',     size: [3, 0.4, 3],    solid: true, c: 1, note: 'Crumbles when stood on' },
  jam:     { name: 'Jam',         size: [4, 0.3, 4],    solid: true, c: 0, note: 'Back to the last flag' },
  spoon:   { name: 'Spoon',       size: [0.6, 0.6, 9],  solid: true, c: 9, w: 1.4, note: 'Spins and knocks you off' },
  flag:    { name: 'Flag',        size: [1.6, 3, 1.6],  one: false, c: 3, note: 'Checkpoint' },
  button:  { name: 'Button',      size: [1, 1, 1],      c: 2, note: 'Worth collecting' },
  start:   { name: 'Start',       size: [2, 0.2, 2],    single: true, c: 8 },
  bell:    { name: 'Bell',        size: [2, 2.6, 2],    single: true, c: 2, note: 'Ring it to finish' }
};

export const THEMES = ['mat', 'room', 'kitchen', 'attic'];
export const MAX_PARTS = 400;

const num = (v, lo, hi, d) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : d;
  return Math.min(hi, Math.max(lo, n));
};
const round = (n) => Math.round(n * 100) / 100;

/** Rebuild a part from untrusted data. Returns null when it isn't a part at all. */
export function cleanPart(raw) {
  if (!raw || typeof raw !== 'object' || !Object.hasOwn(KINDS, raw.k)) return null;
  const kind = KINDS[raw.k];
  const p = Array.isArray(raw.p) ? raw.p : [];
  const s = Array.isArray(raw.s) ? raw.s : [];
  const out = {
    k: raw.k,
    p: [0, 1, 2].map((i) => round(num(p[i], -200, 200, 0))),
    s: [0, 1, 2].map((i) => round(num(s[i], 0.2, 60, kind.size[i]))),
    c: Math.floor(num(raw.c, 0, PALETTE.length - 1, kind.c))
  };
  if (raw.y) out.y = round(num(raw.y, -360, 360, 0));
  if (raw.x) out.x = round(num(raw.x, -80, 80, 0));
  if (raw.w) out.w = round(num(raw.w, -6, 6, 0));
  if (raw.m && ['x', 'y', 'z'].includes(raw.m.a)) {
    out.m = {
      a: raw.m.a, d: round(num(raw.m.d, 0, 30, 3)),
      T: round(num(raw.m.T, 1, 30, 4)), o: round(num(raw.m.o, 0, 1, 0))
    };
  }
  return out;
}

export function cleanLevel(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.parts)) throw new Error('That is not a Knockabout level.');
  const parts = raw.parts.slice(0, MAX_PARTS).map(cleanPart).filter(Boolean);
  if (!parts.length) throw new Error('That level is empty.');
  return {
    name: String(raw.name || 'Untitled').slice(0, 32),
    by: String(raw.by || '').slice(0, 16),
    theme: THEMES.includes(raw.theme) ? raw.theme : 'mat',
    floor: raw.floor !== false,
    parts
  };
}

/* Share links: level -> deflate -> base64url, carried after the # so it never reaches a server. */
async function pump(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}
export async function encodeLevel(level) {
  const packed = await pump(new TextEncoder().encode(JSON.stringify(cleanLevel(level))), new CompressionStream('deflate-raw'));
  let s = '';
  for (const b of packed) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decodeLevel(code) {
  if (code.length > 60000) throw new Error('That link is too long to be a level.');
  let text;
  try {
    const bin = atob(code.trim().replace(/-/g, '+').replace(/_/g, '/'));
    text = new TextDecoder().decode(await pump(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)), new DecompressionStream('deflate-raw')));
    return cleanLevel(JSON.parse(text));
  } catch {
    throw new Error('That level link is broken or incomplete.');
  }
}
