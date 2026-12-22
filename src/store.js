/** Everything a player keeps, in this browser only. */
import { cleanLook, HATS } from './view/Doll.js';
import { cleanLevel } from './sim/parts.js';

const KEY = 'knockabout-v1';
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first visit, or blocked */ }
  const levels = [];
  for (const l of Array.isArray(d.levels) ? d.levels : []) { try { levels.push({ id: String(l.id), level: cleanLevel(l.level) }); } catch { /* skip a damaged one */ } }
  return {
    name: String(d.name || '').slice(0, 16), look: cleanLook(d.look), buttons: count(d.buttons),
    hats: (Array.isArray(d.hats) ? d.hats : []).filter((x) => Object.hasOwn(HATS, x)),
    best: d.best && typeof d.best === 'object' ? d.best : {}, bath: count(d.bath), tagWins: count(d.tagWins),
    marble: { money: count(d.marble?.money), owned: Array.isArray(d.marble?.owned) ? d.marble.owned.map(String) : [] },
    levels, sound: d.sound !== false, music: d.music !== false
  };
}
export const store = load();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; }
}
