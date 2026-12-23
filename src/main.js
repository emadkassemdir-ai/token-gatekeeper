import '@fontsource/lilita-one'; import '@fontsource-variable/figtree'; import './style.css';
import * as THREE from 'three';
import { store, save } from './store.js';
import { sfx } from './audio.js';
import { h, clock } from './ui/dom.js';
import { Input } from './ui/Input.js';
import { loadAssets } from './view/assets.js';
import { HomeScene } from './ui/HomeScene.js';
import { Room, ROOM_MAX } from './net/Room.js';
import { HEROES, GEAR, EMOTES, randomLook } from './view/Doll.js';
import { cleanLevel, decodeLevel } from './sim/parts.js';
import { COURSES } from './levels/courses.js';
import { CourseGame } from './games/CourseGame.js';
import { LavaGame, botNames } from './games/LavaGame.js';
import { TagGame } from './games/TagGame.js';
import { FactoryGame } from './games/FactoryGame.js';
import { Workshop, starter } from './workshop/Workshop.js';
import { rng } from './sim/rng.js';

const GAMES = [
  { id: 'course', name: 'Sky Dash', line: 'Race three obstacle courses above the clouds', color: '#2f8cf5' },
  { id: 'lava', name: 'Lava Climb', line: 'The volcano is filling up. Get to the top', color: '#f2453d' },
  { id: 'tag', name: 'Bomb Tag', line: 'Pass the bomb before it goes off', color: '#8b55f0' },
  { id: 'factory', name: 'Coin Factory', line: 'Build machines, stack up coins, upgrade', color: '#0f9d8f', solo: true },
  { id: 'workshop', name: 'Build', line: 'Make your own levels and send them to friends', color: '#e0457f', solo: true }
];
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

class App {
  constructor() {
    this.store = store; this.canvas = document.getElementById('view'); this.layer = document.getElementById('ui');
    this.gl = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFSoftShadowMap; this.gl.toneMapping = THREE.NoToneMapping;   // keeps the paint the colour it says on the tin
    this.ratio = Math.min(devicePixelRatio, 2); this.slow = 0; this.input = new Input(this.canvas); this.input.onKey = (c) => this.key(c);
    this.toasts = h('div.toasts', { role: 'status' }); document.body.append(this.toasts);
    addEventListener('resize', () => this.resize()); addEventListener('hashchange', () => this.openLink()); this.resize(); this.home();
    let last = performance.now(); const tick = (now) => { requestAnimationFrame(tick); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt > 0) this.frame(dt); }; requestAnimationFrame(tick);
    document.getElementById('loading')?.remove(); this.openLink();
  }
  resize() { this.w = innerWidth; this.h = innerHeight; this.gl.setPixelRatio(this.ratio); this.gl.setSize(this.w, this.h, false); }
  frame(dt) {
    const v = this.view; if (!v || this.busy) return; const aspect = this.w / this.h; if (v.camera.aspect !== aspect) { v.camera.aspect = aspect; v.camera.fov = v === this.game ? (aspect < 1 ? 72 : 58) : v.camera.fov; v.camera.updateProjectionMatrix(); }
    if (v === this.homeScene) v.update(dt, aspect, this.dressing); else v.update(dt, !this.panelOpen);
    if (this.view) this.gl.render(this.view.scene, this.view.camera);
    // Drop resolution on machines that cannot keep up.
    this.slow = dt > 0.03 ? this.slow + 1 : Math.max(0, this.slow - 2); if (this.slow > 90 && this.ratio > 0.8) { this.ratio = Math.max(0.75, this.ratio * 0.75); this.slow = 0; this.resize(); }
  }
  toast(t) { const el = h('div', {}, t); this.toasts.append(el); while (this.toasts.children.length > 3) this.toasts.firstChild.remove(); setTimeout(() => el.remove(), 2600); }
  award(n) { if (n > 0) store.coins += n; save(); }
  get me() { return { name: store.name || 'Player', look: store.look }; }

  /** Stop drawing while a link is packed or unpacked: on slow machines each frame holds the browser's stream steps back. */
  async quietly(work) { this.busy = true; try { return await work; } finally { this.busy = false; } }

  /* ---- panels ---- */
  panel(title, body, actions = [['Close']], { cls = '', stay } = {}) {
    this.closePanel(); this.input.enable(false);
    const box = h(`div.panel${cls ? `.${cls}` : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabIndex: -1 }, h('h2', {}, title), h('div.body', {}, body), h('div.acts', {}, ...actions.map(([t, f, main]) => h(main ? 'button.go' : 'button', { onclick: () => { sfx('click'); if (!f) this.closePanel(); else f(); } }, t))));
    this.panelOpen = h('div.shade', { onpointerdown: (e) => { if (!stay && e.target === this.panelOpen) this.closePanel(); } }, box); document.body.append(this.panelOpen); box.focus({ preventScroll: true });
  }
  closePanel() { this.panelOpen?.remove(); this.panelOpen = null; if (this.game) this.input.enable(true); }
  results(title, lines, prize) {
    const guest = this.room && !this.room.host, again = guest ? [] : [['Play again', () => this.replay(), true]], c = this.last;
    if (!guest && c?.id === 'course' && c.index < COURSES.length - 1) again.push(['Next course', () => this.launch('course', { index: c.index + 1 })]);
    this.panel(title, [...lines.map((l) => h('p', {}, l)), prize > 0 && h('p.prize', {}, h('i.coin'), `${prize} coins earned`), guest && h('p', {}, 'Your host picks what happens next.')],
      this.tested ? [['Back to building', () => this.build(this.tested), true], ['Play again', () => this.replay()]] : [...again, guest ? ['Keep watching'] : ['Home', () => this.home()]], { cls: 'win', stay: true });
  }

  /* ---- moving between screens ---- */
  clear() { this.closePanel(); const g = this.game || this.shop; this.game = this.shop = null; g?.destroy(); if (this.homeScene) { this.homeScene.destroy(); this.homeScene = null; } this.view = null; this.dressing = false; this.input.enable(false); this.layer.replaceChildren(); this.chatLog = null; this.canvas.onpointermove = null; }
  home() {
    if (this.room?.host && this.game) this.room.send({ k: 'home' });
    this.clear(); this.tested = null; this.last = null; this.view = this.homeScene = new HomeScene(store.look); this.canvas.onpointermove = (e) => { if (e.buttons && this.homeScene) this.homeScene.spin += e.movementX * 0.012; }; this.drawHome();
  }
  drawHome() {
    if (!this.homeScene) return; this.dressing = false; const { room } = this, waiting = room && !room.host, el = h('main.home', {},
      h('header', {}, h('h1', {}, 'Knockabout'), h('p', {}, 'Pick a hero, jump into a game, build your own')),
      h('nav.top', {}, h('button.purse', { onclick: () => this.dress(), title: 'Your coins' }, h('i.coin'), String(store.coins)), h('button', { onclick: () => this.dress() }, 'Hero'), h('button', { onclick: () => this.roomPanel() }, room ? `Room ${room.code}` : 'Play together'), h('button', { onclick: () => this.options() }, 'Options')),
      room && h('p.roomline', {}, waiting ? `You are in ${room.people.get('host')?.name || 'your friend'}’s room. They will pick a game.` : `${room.people.size ? `${room.people.size + 1} players here` : `Tell friends the code ${room.code}`}. Pick a game to start it for everyone.`),
      h('section.games', { 'aria-label': 'Games' }, ...GAMES.map((g) => h('button.game', { style: { '--c': g.color }, disabled: waiting, onclick: () => { sfx('click'); this.choose(g); } }, h('img', { src: `./thumbs/${g.id}.jpg`, alt: '', width: 640, height: 400 }), h('b', {}, g.name), h('span', {}, this.record(g) || g.line)))));
    this.layer.replaceChildren(el);
  }
  record(g) { const n = Object.keys(store.best).length; return g.id === 'course' && n ? `${n} of ${COURSES.length} courses finished` : g.id === 'lava' && store.lava ? `Your best climb: ${store.lava} metres` : g.id === 'tag' && store.tagWins ? `${store.tagWins} ${store.tagWins === 1 ? 'win' : 'wins'} so far` : ''; }
  choose(g) {
    if (this.room && g.solo && g.id !== 'workshop') { this.toast(`${g.name} is for one player. Leave the room to play it`); return; }
    if (g.id === 'course') this.panel('Pick a course', h('div.courses', {}, ...COURSES.map((c, i) => h('button', { onclick: () => this.launch('course', { index: i }) }, h('b', {}, c.name), h('span', {}, store.best[i] ? `Best ${clock(store.best[i])}` : `Gold at ${clock(c.medal[0])}`)))));
    else if (g.id === 'workshop') this.shelf(); else this.launch(g.id);
  }
  /** Host or solo: decide the details, tell the room, start. */
  launch(id, extra = {}) {
    if (this.room && !this.room.host) return; const o = { id, seed: seed(), ...extra };
    if (id === 'tag') { const r = rng(o.seed); const n = TagGame.seats(this.room); o.cast = botNames(r, n).map((name, i) => ({ id: `bot${i}`, name, look: randomLook(r) })); }
    this.room?.send({ k: 'start', o, t: 0 }); this.start(o);
  }
  start(o, t = 0) {
    this.clear(); this.last = o; const { id } = o;
    if (id === 'course' && COURSES[o.index]) this.game = new CourseGame(this, COURSES[o.index], { index: o.index });
    else if (id === 'custom') this.game = new CourseGame(this, cleanLevel(o.level), { custom: true });
    else if (id === 'lava') this.game = new LavaGame(this, { seed: Number(o.seed) || 1 });
    else if (id === 'tag') this.game = new TagGame(this, { seed: Number(o.seed) || 1, cast: (Array.isArray(o.cast) ? o.cast : []).slice(0, 5).map((c) => ({ id: String(c?.id), name: String(c?.name || 'Player').slice(0, 16), look: c?.look })) });
    else if (id === 'factory') this.game = new FactoryGame(this); else { this.home(); return; }
    if (t > 0) this.game.world.setTime(t); this.view = this.game; this.drawPlay(); this.input.enable(true);
  }
  replay() { const { id, index, level } = this.last; this.launch(id, id === 'course' ? { index } : id === 'custom' ? { level } : {}); }
  tryLevel(entry) { this.launch('custom', { level: entry.level }); this.tested = entry; this.drawPlay(); }
  build(entry) { if (this.room?.host && this.game) this.room.send({ k: 'home' }); this.clear(); this.tested = null; this.view = this.shop = new Workshop(this, entry); }
  leave() { if (this.tested) this.build(this.tested); else if (this.room && !this.room.host) this.panel('Leave the room?', h('p', {}, 'You will need the code to come back.'), [['Leave', () => this.quitRoom(), true], ['Stay']]); else this.home(); }

  /* ---- in play ---- */
  drawPlay() {
    const pad = h('button.jump', { 'aria-label': 'Jump', onpointerdown: (e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); this.input.press(); }, onpointerup: () => this.input.release(), onpointercancel: () => this.input.release(), oncontextmenu: (e) => e.preventDefault() }, 'Jump');
    this.big = h('b'); this.small = h('span'); this.board = h('div.board', {}, this.big, this.small); this.input.nub = h('div.stick', {}, h('i'));
    const talk = this.room && h('form.chat', { onsubmit: (e) => { e.preventDefault(); const i = e.target.elements.say, t = i.value.trim(); if (t) { this.room.say({ k: 'chat', t }); this.chat('You', t); } i.value = ''; i.blur(); } }, this.chatLog = h('div.log'), h('input', { name: 'say', id: 'say', maxLength: 120, placeholder: this.input.touch ? 'Chat' : 'Press T to chat', autocomplete: 'off', 'aria-label': 'Chat message' }));
    this.layer.replaceChildren(h('div.play', {}, h('button.back', { onclick: () => this.leave() }, this.tested ? 'Back to building' : 'Leave'), this.board, h('div.emotes', {}, ...EMOTES.map((e, i) => h('button', { title: `Key ${i + 1}`, onclick: () => this.game?.emote(e) }, e)), h('button', { onclick: () => this.options() }, 'Options')), talk, this.input.nub, pad, !this.input.touch && h('p.keys', {}, 'WASD to move, Space to jump, mouse to look')));
    setTimeout(() => this.layer.querySelector('.keys')?.remove(), 7000);
  }
  hud(big, small, alert) { if (this.big.textContent !== big) this.big.textContent = big; if (this.small.textContent !== small) this.small.textContent = small; this.board.classList.toggle('alert', !!alert); }
  chat(who, t) { if (!this.chatLog) { this.toast(`${who}: ${t}`); return; } const p = h('p', {}, h('b', {}, `${who} `), t); this.chatLog.append(p); while (this.chatLog.children.length > 6) this.chatLog.firstChild.remove(); setTimeout(() => p.remove(), 14000); sfx('click'); }
  key(c) { const n = Number(c.replace('Digit', '')); if (n >= 1 && n <= EMOTES.length) this.game?.emote(EMOTES[n - 1]); if (c === 'KeyT') { document.exitPointerLock?.(); setTimeout(() => document.getElementById('say')?.focus()); } if (c === 'Escape' && !this.panelOpen) this.options(); if (c === 'KeyR' && this.game instanceof CourseGame) { this.game.body.respawn(); } }
  options() {
    const flip = (k, on, off) => h('button', { onclick: (e) => { store[k] = !store[k]; save(); e.target.textContent = store[k] ? on : off; } }, store[k] ? on : off);
    this.panel('Options', [h('div.choices', {}, flip('sound', 'Sound on', 'Sound off'), flip('music', 'Music on', 'Music off')), h('p', {}, 'Move with WASD or the arrow keys. Jump with Space, and hold it to go higher. Click the game to look with the mouse, scroll to zoom, R goes back to your last flag, and 1 to 4 are emotes.'), h('p', {}, 'On a phone or tablet, slide your left thumb to walk and your right thumb to look.')],
      this.game ? [['Keep playing', null, true], [this.tested ? 'Back to building' : 'Leave game', () => { this.closePanel(); this.leave(); }]] : [['Done', null, true]]);
  }

  /* ---- dressing up ---- */
  dress(tab = 'Hero') {
    this.dressing = true; const L = store.look, key = tab === 'Hero' ? 'hero' : 'gear', scroll = this.layer.querySelector('.cards')?.scrollTop || 0;
    const wear = (v) => { L[key] = v; save(); this.homeScene.doll.dress(L); this.homeScene.doll.play('Cheer'); this.dress(tab); };
    const card = (id, name, cost) => { const own = !cost || store.owned.includes(id); return h('button', { className: L[key] === id ? 'on' : own ? '' : 'locked', 'aria-pressed': String(L[key] === id), onclick: () => {
      if (own) { sfx('click'); wear(id); } else if (store.coins >= cost) { store.coins -= cost; store.owned.push(id); sfx('buy'); wear(id); } else this.toast(`${cost - store.coins} more coins needed`); } },
    h('img', { src: `./thumbs/${key}-${id}.png`, alt: '', width: 160, height: 160 }), h('b', {}, name), h('small', {}, ...(own ? [L[key] === id ? 'Selected' : 'Yours'] : [h('i.coin'), String(cost)]))); };
    const cards = tab === 'Hero' ? Object.entries(HEROES).map(([id, x]) => card(id, x.name, x.cost)) : Object.entries(GEAR).map(([id, x]) => card(id, id, x[0]));
    this.layer.replaceChildren(h('div.dress', {}, h('div.dresshead', {}, h('h2', {}, 'Your hero'), h('span.purse', {}, h('i.coin'), String(store.coins))), h('label', { htmlFor: 'player-name' }, 'Name'), h('input', { id: 'player-name', value: store.name, maxLength: 16, placeholder: 'Player', autocomplete: 'off', onchange: (e) => { store.name = e.target.value.trim(); save(); } }),
      h('div.tabs', { role: 'tablist' }, ...['Hero', 'Item'].map((t) => h('button', { role: 'tab', 'aria-selected': String(t === tab), className: t === tab ? 'on' : '', onclick: () => this.dress(t) }, t))), h('div.cards', {}, ...cards), h('button.go', { onclick: () => this.drawHome() }, 'Done')));
    this.layer.querySelector('.cards').scrollTop = scroll;
  }

  /* ---- workshop shelf and links ---- */
  shelf() {
    const add = (level) => { const e = { id: seed().toString(36), level }; store.levels.push(e); save(); this.build(e); };
    this.panel('Your levels', [store.levels.length ? h('div.courses', {}, ...store.levels.map((e) => h('div.saved', {}, h('b', {}, e.level.name), h('span', {}, `${e.level.parts.length} pieces`), h('button', { onclick: () => this.launch('custom', { level: e.level }) }, 'Play'), !this.room && h('button', { onclick: () => this.build(e) }, 'Edit'),
      h('button', { onclick: (ev) => { if (ev.target.textContent === 'Delete') { ev.target.textContent = 'Really?'; return; } store.levels.splice(store.levels.indexOf(e), 1); save(); this.shelf(); } }, 'Delete')))) : h('p', {}, 'You have not built anything yet. The example gives you something to pull apart.')],
      this.room ? [['Close']] : [['New from example', () => add(starter()), true], ['Empty island', () => add(cleanLevel({ name: 'Untitled', parts: [{ k: 'start', p: [0, 0.1, 0] }] }))], ['Close']]);
  }
  async openLink() {
    const code = /^#level=(.+)$/.exec(location.hash)?.[1], room = /^#room=([A-Za-z]{5})$/.exec(location.hash)?.[1]; if (!code && !room) return; history.replaceState(null, '', location.pathname + location.search);
    if (room) { this.home(); this.roomPanel(room.toUpperCase()); return; }
    try { const level = await this.quietly(decodeLevel(code)); this.home(); this.panel(level.name, h('p', {}, level.by ? `${level.by} built this level and sent it to you.` : 'Somebody built this level and sent it to you.'), [['Play', () => this.launch('custom', { level }), true], ['Keep a copy', () => { store.levels.push({ id: seed().toString(36), level }); save(); this.closePanel(); this.toast('Saved to your levels'); }], ['Not now']]); }
    catch (e) { this.panel('That link did not work', h('p', {}, e.message)); }
  }

  /* ---- rooms ---- */
  roomPanel(code = '') {
    const { room } = this; if (room) {
      const link = `${location.origin}${location.pathname}#room=${room.code}`;
      this.panel(`Room ${room.code}`, [h('p', {}, `${room.people.size + 1} of ${ROOM_MAX} players`), h('ul', {}, h('li', {}, `${this.me.name} (you)`), ...[...room.people.values()].map((p) => h('li', {}, p.name))), h('p', {}, 'Share the code or the link with people you know. Rooms are not listed anywhere.')],
        [['Copy link', async () => { try { await navigator.clipboard.writeText(link); this.toast('Link copied'); } catch { this.toast(`The code is ${room.code}`); } }, true], ['Leave room', () => this.quitRoom()], ['Close']]); return;
    }
    const field = h('input', { id: 'room-code', value: code, maxLength: 5, placeholder: 'Five letters', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false }), name = h('input', { id: 'room-name', value: store.name, maxLength: 16, placeholder: 'Player', autocomplete: 'off' }), msg = h('p.error', { role: 'alert' });
    const go = async (fn) => { if (this.joining) return; this.joining = true; store.name = name.value.trim(); save(); msg.textContent = 'Connecting…'; try { const r = await fn(); this.enter(r); } catch (e) { msg.textContent = e.message; } this.joining = false; };
    this.panel('Play together', [h('label', { htmlFor: 'room-name' }, 'Your name'), name, h('label', { htmlFor: 'room-code' }, 'Friend’s room code'), h('div.join', {}, field, h('button.go', { onclick: () => go(() => Room.join(this.me, field.value)) }, 'Join')), msg, h('p', {}, 'Or open a room and send them your code. Players connect straight to each other, so only share it with people you know.')], [['Open a room', () => go(() => Room.host(this.me))], ['Close']]);
  }
  enter(room) {
    this.room = room; const redraw = () => { if (this.homeScene && !this.dressing) this.drawHome(); };
    Object.assign(room.on, {
      join: (p) => { this.game?.addOther(p); this.toast(`${p.name} joined`); redraw(); }, leave: (p) => { this.game?.dropOther(p.id); this.toast(`${p.name} left`); redraw(); }, state: (id, s) => this.game?.netState(id, s), chat: (n, t) => this.chat(n, t), emote: (m) => this.game?.others.get(m.id)?.doll.play(m.e),
      ev: (m) => { const n = room.people.get(m.id)?.name; if (!n) return; if (m.e === 'finish') this.toast(`${n} finished in ${clock(Math.max(0, m.v))}`); if (m.e === 'lava') this.toast(`${n} climbed ${Math.floor(m.v)} metres`); },
      arrived: (id) => { if (this.game && this.last) room.sendTo(id, { k: 'start', o: this.last, t: this.game.world.t }); },
      closed: () => { this.room = null; this.home(); this.toast('The host closed the room'); }
    });
    // Only the host's word counts for these.
    if (!room.host) Object.assign(room.on, { start: (m) => { if (m.o && typeof m.o === 'object') try { this.start(m.o, Number.isFinite(m.t) ? m.t : 0); } catch { this.home(); } }, home: () => this.home(), tag: (m) => this.game?.onTag?.(m), clock: (m) => { const w = this.game?.world; if (w && Number.isFinite(m.t) && Math.abs(w.t - m.t) > 0.15) w.setTime(m.t); } });
    else room.beat = setInterval(() => { if (this.game) room.send({ k: 'clock', t: this.game.world.t }); }, 3000);
    this.closePanel(); if (this.homeScene) this.drawHome(); if (room.host) this.roomPanel();
  }
  quitRoom() { clearInterval(this.room?.beat); this.room?.close(); this.room = null; this.home(); }
}

const bar = document.querySelector('#loading i');
try {
  await Promise.all([loadAssets((k) => { bar.style.width = `${k * 100}%`; }), document.fonts.load('40px "Lilita One"').catch(() => {})]);
  window.knockabout = new App();
} catch (e) { console.error(e); const l = document.getElementById('loading'); if (l) l.textContent = /fetch|load|network/i.test(e.message) ? 'The game files did not load. Check your connection and refresh.' : 'Knockabout needs WebGL to run. Try turning on hardware acceleration, or use another browser.'; }
