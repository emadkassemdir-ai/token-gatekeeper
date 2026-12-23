/** The level builder: pick a piece, tap to place it, tap a placed piece to change it. */
import * as THREE from 'three';
import { KINDS, PALETTE, THEMES, MAX_PARTS, cleanLevel, cleanPart, encodeLevel } from '../sim/parts.js';
import { partModel, dispose } from '../view/models.js';
import { buildScenery } from '../view/scenery.js';
import { h } from '../ui/dom.js';
import { store, save } from '../store.js';
import { sfx } from '../audio.js';

const THEME_NAMES = { sky: 'Daytime', sunset: 'Sunset', night: 'Night', city: 'City' };
export const starter = () => cleanLevel({
  name: 'My first level', theme: 'sky', floor: true, parts: [
    { k: 'start', p: [0, 0.1, 10], y: 180 }, { k: 'block', p: [0, 0.4, 5], s: [4, 0.8, 3], c: 5 }, { k: 'block', p: [0, 1.2, 1], s: [4, 0.8, 3], c: 2 }, { k: 'barrel', p: [0, 1.5, -3.5], s: [3, 3, 3], c: 0 },
    { k: 'block', p: [0, 3, -9], s: [4, 1, 4], c: 7, m: { a: 'x', d: 3, T: 5, o: 0 } }, { k: 'coin', p: [0, 4.8, -9] }, { k: 'island', p: [0, 3.7, -15.5], s: [6, 0.6, 6] }, { k: 'finish', p: [0, 5.7, -15.5] }]
});
const snap = (n, g = 0.5) => Math.round(n / g) * g;

export class Workshop {
  constructor(app, entry) {
    this.app = app; this.entry = entry; this.level = structuredClone(entry.level); this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 700);
    this.target = new THREE.Vector3(0, 2, -2); this.yaw = 0.7; this.pitch = 0.62; this.dist = 30; this.tool = null; this.sel = -1; this.past = []; this.future = []; this.ray = new THREE.Raycaster();
    this.parts = new THREE.Group(); this.box = new THREE.BoxHelper(new THREE.Object3D(), '#ffffff'); this.box.material.depthTest = false; this.box.visible = false;
    this.ui = h('div.shop'); app.layer.append(this.ui); this.theme(); this.rebuild(); this.bind(); this.draw();
  }
  theme() {
    if (this.scenery) dispose(this.scenery.group);
    this.scenery = buildScenery(this.scene, this.level.theme, { floor: true }); this.scene.add(this.parts, this.box);
  }
  rebuild() {
    for (const m of [...this.parts.children]) dispose(m);
    this.level.parts.forEach((p, i) => { const m = partModel(p); m.userData.i = i; this.parts.add(m); }); this.mark();
  }
  mark() { const m = this.parts.children[this.sel]; this.box.visible = !!m; if (m) { this.box.setFromObject(m); } }
  remember() { this.past.push(JSON.stringify(this.level)); if (this.past.length > 80) this.past.shift(); this.future = []; }
  travel(from, to) { if (!from.length) return; to.push(JSON.stringify(this.level)); const theme = this.level.theme; this.level = JSON.parse(from.pop()); this.sel = -1; if (theme !== this.level.theme) this.theme(); this.rebuild(); this.draw(); this.keep(); }
  change(fn) { this.remember(); fn(this.level.parts[this.sel]); this.level.parts[this.sel] = cleanPart(this.level.parts[this.sel]); this.rebuild(); this.draw(); this.keep(); sfx('click'); }
  keep() { this.entry.level = cleanLevel({ ...this.level, parts: this.level.parts.length ? this.level.parts : [{ k: 'start' }] }); if (!save()) this.app.toast('This browser is not letting the level save'); }

  bind() {
    const cv = this.app.canvas, on = (t, f, o) => { cv.addEventListener(t, f, o); (this.off ||= []).push(() => cv.removeEventListener(t, f, o)); }, pts = new Map(); let moved = 0, spread = 0;
    on('pointerdown', (e) => { document.activeElement?.blur?.(); pts.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (pts.size === 1) moved = 0; else moved = 99; spread = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    on('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (moved < 6) return;
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (spread) this.dist *= spread / d; spread = d; this.pan(dx / 2, dy / 2); }
      else if (p.b === 2 || e.shiftKey) this.pan(dx, dy); else { this.yaw -= dx * 0.006; this.pitch += dy * 0.006; }
      this.limit();
    });
    const up = (e) => { const p = pts.get(e.pointerId); pts.delete(e.pointerId); spread = 0; if (p && !pts.size && moved < 6 && p.b === 0 && e.type === 'pointerup') this.tap(e.clientX, e.clientY); };
    on('pointerup', up); on('pointercancel', up); on('contextmenu', (e) => e.preventDefault()); on('wheel', (e) => { e.preventDefault(); this.dist *= e.deltaY > 0 ? 1.1 : 0.9; this.limit(); }, { passive: false });
    const key = (e) => {
      if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || this.app.panelOpen) return; const cmd = e.ctrlKey || e.metaKey;
      if (cmd && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? this.travel(this.future, this.past) : this.travel(this.past, this.future); }
      else if (cmd && e.code === 'KeyD' && this.sel >= 0) { e.preventDefault(); this.copy(); } else if (cmd) return;
      else if (e.code === 'Delete' || e.code === 'Backspace') this.remove(); else if (e.code === 'Escape') this.pick(null, -1);
      else if (this.sel >= 0 && e.code.startsWith('Arrow')) { e.preventDefault(); this.nudge({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code]); }
      else if (this.sel >= 0 && (e.code === 'KeyQ' || e.code === 'KeyE')) this.change((p) => { p.p[1] += e.code === 'KeyE' ? 0.5 : -0.5; }); else if (this.sel >= 0 && e.code === 'KeyR') this.change((p) => { p.y = ((p.y || 0) + 15) % 360; });
    };
    addEventListener('keydown', key); this.off.push(() => removeEventListener('keydown', key));
  }
  limit() { this.pitch = Math.max(0.08, Math.min(1.5, this.pitch)); this.dist = Math.max(6, Math.min(80, this.dist)); }
  pan(dx, dy) { const k = this.dist * 0.0016, s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.target.x -= (dx * c + dy * s) * k; this.target.z += (dx * s - dy * c) * k; this.target.clamp(new THREE.Vector3(-70, 0, -70), new THREE.Vector3(70, 60, 70)); }
  /** Arrow directions follow the camera, squared up to the grid. */
  nudge([x, y]) { const q = Math.round(this.yaw / (Math.PI / 2)) * Math.PI / 2, c = Math.round(Math.cos(q)), s = Math.round(Math.sin(q)); this.change((p) => { p.p[0] += (x * c - y * s) * 0.5; p.p[2] += (-x * s - y * c) * 0.5; }); }
  tap(x, y) {
    const r = this.app.canvas.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObjects(this.parts.children, true)[0]; let owner = hit?.object; while (owner && owner.userData.i === undefined) owner = owner.parent;
    if (!this.tool) { this.pick(null, owner ? owner.userData.i : -1); return; }
    const at = hit ? hit.point : this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (!at || Math.hypot(at.x, at.z) > 90) return;
    if (this.level.parts.length >= MAX_PARTS) { this.app.toast(`A level can hold ${MAX_PARTS} pieces`); return; }
    const kind = KINDS[this.tool]; this.remember();
    if (kind.single) this.level.parts = this.level.parts.filter((p) => p.k !== this.tool);
    const n = hit?.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : new THREE.Vector3(0, 1, 0), half = kind.size.map((s) => s / 2);
    // Sit on top of what was tapped, or against its side.
    const lift = this.tool === 'coin' ? 0.8 : this.tool === 'ramp' ? 1.1 : this.tool === 'spinner' ? 0.45 : half[1];
    const side = Math.abs(n.y) < 0.5, pos = [snap(at.x + (side ? n.x * half[0] : 0)), 0, snap(at.z + (side ? n.z * half[2] : 0))]; pos[1] = side ? snap(at.y, 0.1) : Math.round(at.y * 10) / 10 + lift;
    this.level.parts.push(cleanPart({ k: this.tool, p: pos, s: kind.size, c: kind.c, x: kind.x, w: kind.w })); this.sel = this.level.parts.length - 1; sfx('land'); this.rebuild(); this.draw(); this.keep();
  }
  pick(tool, sel = -1) { this.tool = tool; this.sel = sel; this.mark(); this.draw(); }
  copy() { if (this.level.parts.length >= MAX_PARTS || KINDS[this.level.parts[this.sel].k].single) return; this.remember(); const p = structuredClone(this.level.parts[this.sel]); p.p[0] += p.s[0] + 0.5; this.level.parts.push(cleanPart(p)); this.sel = this.level.parts.length - 1; this.rebuild(); this.draw(); this.keep(); }
  remove() { if (this.sel < 0) return; this.remember(); this.level.parts.splice(this.sel, 1); this.sel = -1; this.rebuild(); this.draw(); this.keep(); sfx('crack'); }

  async share() {
    this.keep(); const url = `${location.origin}${location.pathname}#level=${await this.app.quietly(encodeLevel({ ...this.level, by: store.name }))}`;
    const box = h('input', { id: 'share-link', value: url, readOnly: true, onfocus: (e) => e.target.select() });
    this.app.panel('Share this level', [h('p', {}, 'Anyone with this link can play your level. The whole level is inside the link, so send it again after you make changes.'), box],
      [['Copy link', async () => { try { await navigator.clipboard.writeText(url); this.app.toast('Link copied'); } catch { box.focus(); box.select(); this.app.toast('Press copy on your keyboard'); } }, true], ['Done']]);
  }
  test() { this.keep(); if (!this.level.parts.some((p) => p.k === 'start')) this.app.toast('No Start placed, so you begin in the middle'); this.app.tryLevel(this.entry); }

  draw() {
    const b = (t, f, o = {}) => h('button', { onclick: f, ...o }, t), p = this.level.parts[this.sel], tray = this.ui.querySelector('.tray')?.scrollLeft || 0;
    const top = h('div.bar', {}, b('Back', () => this.app.home()), h('input.name', { id: 'level-name', value: this.level.name, maxLength: 32, 'aria-label': 'Level name', onchange: (e) => { this.level.name = e.target.value.trim() || 'Untitled'; this.keep(); } }),
      b('Undo', () => this.travel(this.past, this.future), { disabled: !this.past.length }), b('Redo', () => this.travel(this.future, this.past), { disabled: !this.future.length }), b('Scene', () => this.setup()), b('Share', () => this.share()), h('button.go', { onclick: () => this.test() }, 'Try it'));
    const pick = h('div.tray', { role: 'toolbar', 'aria-label': 'Pieces' }, h('button', { className: this.tool ? '' : 'on', onclick: () => this.pick(null, this.sel) }, h('i', { style: { background: '#ffffff' } }), 'Select'),
      ...Object.entries(KINDS).map(([k, v]) => h('button', { className: this.tool === k ? 'on' : '', title: v.note || v.name, onclick: () => { sfx('click'); this.pick(k); } }, h('i', { style: { background: PALETTE[v.c][1] } }), v.name)));
    this.ui.replaceChildren(top, p ? this.inspector(p, b) : h('p.hint', {}, this.tool ? (KINDS[this.tool].note ? `${KINDS[this.tool].name}: ${KINDS[this.tool].note.toLowerCase()}. Tap to place it.` : 'Tap the ground or another piece to place it.') : 'Pick a piece below, or tap one to change it. Drag to look around.'), pick);
    this.ui.querySelector('.tray').scrollLeft = tray;
  }
  inspector(p, b) {
    const kind = KINDS[p.k], row = (t, ...x) => h('div.row', {}, h('span', {}, t), ...x), fixed = !kind.solid;
    const size = (i, d) => () => this.change((q) => { q.s[i] = Math.max(i === 1 ? 0.4 : 1, q.s[i] + d); if (kind.round && i !== 1) q.s[2] = q.s[0] = q.s[i]; }), dims = kind.round ? [['Width', 0], ['Height', 1]] : [['Width', 0], ['Height', 1], ['Length', 2]];
    const motion = p.m ? { x: 'Side to side', y: 'Up and down', z: 'Back and forth' }[p.m.a] : p.w && p.k !== 'spinner' ? 'Spin' : 'Still';
    return h('div.inspect', {}, h('h2', {}, kind.name),
      row('Move', b('←', () => this.nudge([-1, 0]), { 'aria-label': 'Left' }), b('→', () => this.nudge([1, 0]), { 'aria-label': 'Right' }), b('↑', () => this.nudge([0, 1]), { 'aria-label': 'Away' }), b('↓', () => this.nudge([0, -1]), { 'aria-label': 'Closer' })),
      row('Height off floor', b('Lower', () => this.change((q) => { q.p[1] -= 0.5; })), b('Raise', () => this.change((q) => { q.p[1] += 0.5; }))),
      row('Turn', b('Left', () => this.change((q) => { q.y = ((q.y || 0) + 15) % 360; })), b('Right', () => this.change((q) => { q.y = ((q.y || 0) - 15) % 360; }))),
      p.k === 'ramp' && row('Slope', b('Flatter', () => this.change((q) => { q.x = Math.min(0, (q.x || 0) + 4); })), b('Steeper', () => this.change((q) => { q.x = Math.max(-44, (q.x || 0) - 4); }))),
      !fixed && dims.map(([t, i]) => row(`${t} ${p.s[i]}`, b('−', size(i, -0.5), { 'aria-label': `Less ${t}` }), b('+', size(i, 0.5), { 'aria-label': `More ${t}` }))),
      !fixed && p.k !== 'spinner' && row('Motion', h('select', { id: 'motion', value: null, onchange: (e) => this.change((q) => { delete q.m; delete q.w; const a = { 'Side to side': 'x', 'Up and down': 'y', 'Back and forth': 'z' }[e.target.value]; if (a) q.m = { a, d: 2.5, T: 5, o: 0 }; else if (e.target.value === 'Spin') q.w = 0.8; }) }, ...['Still', 'Side to side', 'Up and down', 'Back and forth', 'Spin'].map((o) => h('option', { value: o, selected: o === motion }, o)))),
      p.m && row(`Reach ${p.m.d}`, b('−', () => this.change((q) => { q.m.d = Math.max(0.5, q.m.d - 0.5); })), b('+', () => this.change((q) => { q.m.d += 0.5; }))),
      (p.m || p.w) && row('Speed', b('Slower', () => this.change((q) => { if (q.m) q.m.T += 1; else q.w *= 0.8; })), b('Faster', () => this.change((q) => { if (q.m) q.m.T = Math.max(1.5, q.m.T - 1); else q.w *= 1.25; })), p.w ? b('Reverse', () => this.change((q) => { q.w *= -1; })) : null),
      !['faller', 'lava', 'finish', 'start', 'deck', 'island', 'flag', 'coin'].includes(p.k) && h('div.swatches', {}, ...PALETTE.map(([n, c], i) => h('button', { 'aria-label': n, title: n, className: i === p.c ? 'on' : '', style: { background: c }, onclick: () => this.change((q) => { q.c = i; }) }))),
      h('div.row', {}, !kind.single && b('Copy', () => this.copy()), b('Delete', () => this.remove()), b('Done', () => this.pick(null))));
  }
  setup() {
    const { app } = this, set = (fn) => { this.remember(); fn(); this.theme(); this.rebuild(); this.draw(); this.keep(); this.setup(); };
    app.panel('Set the scene', [h('p', {}, 'Where does this level happen?'), h('div.choices', {}, ...THEMES.map((t) => h('button', { className: this.level.theme === t ? 'on' : '', onclick: () => set(() => { this.level.theme = t; }) }, THEME_NAMES[t]))),
      h('p', {}, 'What happens if you miss a jump?'), h('div.choices', {}, h('button', { className: this.level.floor ? 'on' : '', onclick: () => set(() => { this.level.floor = true; }) }, 'Land on the floor'), h('button', { className: this.level.floor ? '' : 'on', onclick: () => set(() => { this.level.floor = false; }) }, 'Fall and go back'))], [['Done', null, true]]);
  }
  update(dt) {
    this.t = (this.t || 0) + dt; this.camera.position.set(this.target.x + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, this.target.y + Math.sin(this.pitch) * this.dist, this.target.z + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist); this.camera.lookAt(this.target);
    // Preview motion, except on the piece being edited.
    this.parts.children.forEach((m, i) => { const p = m.userData.part; if (i === this.sel) return; if (p.m) m.position[p.m.a] = p.p['xyz'.indexOf(p.m.a)] + Math.sin(this.t * 2 * Math.PI / p.m.T + p.m.o * 6.283) * p.m.d; if (p.w) m.rotation.y = (p.y || 0) * Math.PI / 180 + this.t * p.w; });
    this.scenery.update(this.t, this.target);
  }
  destroy() { for (const f of this.off) f(); this.ui.remove(); for (const c of [...this.scene.children]) dispose(c); this.scenery.sun.shadow.map?.dispose(); }
}
