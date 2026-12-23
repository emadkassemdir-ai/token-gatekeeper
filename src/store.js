/** Everything a player keeps, in this browser only. */
import { cleanLook, GEAR, HEROES } from './view/Doll.js';
import { cleanLevel } from './sim/parts.js';

const KEY = 'knockabout-v2';
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);

function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* first visit, or blocked */ }
  const levels = [];
  for (const l of Array.isArray(d.levels) ? d.levels : []) { try { levels.push({ id: String(l.id), level: cleanLevel(l.level) }); } catch { /* skip a damaged one */ } }
  return {
    name: String(d.name || '').slice(0, 16), look: cleanLook(d.look), coins: count(d.coins),
    owned: (Array.isArray(d.owned) ? d.owned : []).filter((x) => Object.hasOwn(HEROES, x) || Object.hasOwn(GEAR, x)),
    best: d.best && typeof d.best === 'object' ? d.best : {}, lava: count(d.lava), tagWins: count(d.tagWins),
    factory: { money: count(d.factory?.money), owned: Array.isArray(d.factory?.owned) ? d.factory.owned.map(String) : [] },
    levels, sound: d.sound !== false, music: d.music !== false
  };
}
export const store = load();
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; }
}
