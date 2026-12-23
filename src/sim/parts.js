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
  ['Red', '#f2453d'], ['Orange', '#ff8a1f'], ['Yellow', '#ffc928'], ['Green', '#3fc552'],
  ['Teal', '#12b5a6'], ['Blue', '#2f8cf5'], ['Purple', '#8b55f0'], ['Pink', '#ff6fae'],
  ['White', '#f4f7ff'], ['Slate', '#5b6785']
];

export const KINDS = {
  block:   { name: 'Block',      size: [4, 1, 4],      solid: true, c: 5 },
  island:  { name: 'Island',     size: [5, 0.6, 5],    solid: true, round: true, c: 3 },
  deck:    { name: 'Wood deck',  size: [4, 0.6, 3],    solid: true, c: 1 },
  beam:    { name: 'Beam',       size: [0.8, 0.8, 8],  solid: true, c: 2 },
  barrel:  { name: 'Barrel',     size: [2.6, 2, 2.6],  solid: true, round: true, c: 0 },
  ramp:    { name: 'Ramp',       size: [3, 0.4, 6],    solid: true, c: 6, x: -22 },
  bouncer: { name: 'Bouncer',    size: [3, 1, 3],      solid: true, c: 7, note: 'Launches you high' },
  faller:  { name: 'Faller',     size: [3, 0.5, 3],    solid: true, c: 1, note: 'Drops when stood on' },
  lava:    { name: 'Lava',       size: [4, 0.3, 4],    solid: true, c: 0, note: 'Back to the last flag' },
  spinner: { name: 'Spinner',    size: [0.6, 0.6, 9],  solid: true, c: 0, w: 1.4, note: 'Knocks you flying' },
  flag:    { name: 'Flag',       size: [1.6, 3, 1.6],  c: 6, note: 'Checkpoint' },
  coin:    { name: 'Coin',       size: [1, 1, 1],      c: 2, note: 'Worth collecting' },
  start:   { name: 'Start',      size: [2, 0.2, 2],    single: true, c: 8 },
  finish:  { name: 'Finish',     size: [4, 3.4, 1.6],  single: true, c: 8, note: 'Get here to win' }
};

export const THEMES = ['sky', 'sunset', 'night', 'city'];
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
    theme: THEMES.includes(raw.theme) ? raw.theme : 'sky',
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
