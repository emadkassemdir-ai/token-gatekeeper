/**
 * Rooms for up to eight friends. One browser hosts, everyone else connects
 * straight to it, and it passes messages along. PeerJS's free public broker is
 * only used to introduce the browsers. Nothing is listed anywhere: you need the code.
 */
import Peer from 'peerjs';
import { cleanLook } from '../view/Doll.js';

export const ROOM_MAX = 8;
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
const PREFIX = 'knockabout-room-';
const opts = () => window.KNOCKABOUT_PEER || {};      // tests point this at a local broker
const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n);
export const cleanState = (d) => (Array.isArray(d) && d.length >= 6 && d.slice(0, 6).every((n) => typeof n === 'number' && Math.abs(n) < 1e4) ? d.slice(0, 6) : null);

export class Room {
  constructor(me) { this.me = me; this.links = new Map(); this.people = new Map(); this.host = false; this.code = ''; this.on = {}; }

  static host(me) {
    const room = new Room(me); room.host = true;
    const go = (tries) => new Promise((ok, no) => {
      room.code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => LETTERS[b % LETTERS.length]).join('');
      const peer = room.peer = new Peer(PREFIX + room.code, opts()); let open = false;
      const timer = setTimeout(() => { peer.destroy(); no(new Error('Could not reach the matchmaking service. Check your connection and try again.')); }, 12000);
      peer.on('open', () => { open = true; clearTimeout(timer); room.id = 'host'; ok(room); });
      peer.on('error', (e) => {
        if (open) return;
        clearTimeout(timer); peer.destroy();
        if (e.type === 'unavailable-id' && tries) go(tries - 1).then(ok, no); else no(new Error('Could not open a room. Check your connection and try again.'));
      });
      peer.on('disconnected', () => { if (open && !peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 2000); });
      peer.on('connection', (c) => room.accept(c));
    });
    return go(3);
  }

  static join(me, code) {
    const room = new Room(me); room.code = text(code, 12).toUpperCase().replace(/[^A-Z]/g, '');
    return new Promise((ok, no) => {
      if (room.code.length !== 5) { no(new Error('Room codes are five letters.')); return; }
      const peer = room.peer = new Peer(opts()); let done = false;
      const fail = (m) => { if (done) return; done = true; clearTimeout(timer); peer.destroy(); no(new Error(m)); };
      const timer = setTimeout(() => fail('That room did not answer. Ask your friend to check it is still open.'), 20000);
      peer.on('error', (e) => fail(e.type === 'peer-unavailable' ? `There is no open room called ${room.code}.` : 'Could not connect. Check your connection and try again.'));
      peer.on('open', () => {
        const c = peer.connect(PREFIX + room.code, { reliable: true });
        c.on('open', () => c.send({ k: 'hello', name: me.name, look: me.look }));
        c.on('data', (m) => {
          if (!m || typeof m !== 'object') return;
          if (m.k === 'full') { fail('That room is full.'); return; }
          if (m.k === 'welcome' && !done) { done = true; clearTimeout(timer); room.id = String(m.id); room.links.set('host', c); ok(room); }
          room.receive(m, 'host');
        });
        c.on('close', () => { if (!done) fail('That room closed.'); else if (!room.left) { room.close(); room.on.closed?.(); } });
      });
    });
  }

  accept(c) {
    let id = null, budget = 60;
    const refill = setInterval(() => { budget = 60; }, 1000);
    c.on('data', (m) => {
      if (!m || typeof m !== 'object' || --budget < 0) return;
      if (!id) {
        if (m.k !== 'hello') return;
        if (this.people.size + 1 >= ROOM_MAX) { c.send({ k: 'full' }); setTimeout(() => c.close(), 300); return; }
        id = 'g' + Math.random().toString(36).slice(2, 8);
        const person = { id, name: text(m.name, 16) || 'Player', look: cleanLook(m.look) };
        c.send({ k: 'welcome', id });
        c.send({ k: 'join', p: { id: 'host', name: this.me.name, look: this.me.look } });
        for (const p of this.people.values()) c.send({ k: 'join', p });
        this.links.set(id, c); this.send({ k: 'join', p: person }, id); this.receive({ k: 'join', p: person }, id);
        this.on.arrived?.(id);
        return;
      }
      // Guests may only speak for themselves; the game itself belongs to the host.
      if (m.k === 'st') { const s = cleanState(m.s); if (!s) return; m = { k: 'st', id, s }; }
      else if (m.k === 'chat') m = { k: 'chat', id, t: text(m.t, 120) };
      else if (m.k === 'emote') m = { k: 'emote', id, e: text(m.e, 12) };
      else if (m.k === 'ev') m = { k: 'ev', id, e: text(m.e, 12), v: Number.isFinite(m.v) ? m.v : 0 };
      else return;
      this.send(m, id); this.receive(m, id);
    });
    const gone = () => { clearInterval(refill); if (id && this.links.delete(id)) { this.send({ k: 'leave', id }); this.receive({ k: 'leave', id }); } };
    c.on('close', gone); c.on('error', gone);
  }

  receive(m) {
    if (m.k === 'join' && m.p) { const p = { id: String(m.p.id), name: text(m.p.name, 16) || 'Player', look: cleanLook(m.p.look) }; if (p.id !== this.id) { this.people.set(p.id, p); this.on.join?.(p); } }
    else if (m.k === 'leave') { const p = this.people.get(m.id); this.people.delete(m.id); if (p) this.on.leave?.(p); }
    else if (m.k === 'st') { const s = cleanState(m.s); if (s && m.id !== this.id) this.on.state?.(m.id, s); }
    else if (m.k === 'chat') { const t = text(m.t, 120); if (t && m.id !== this.id) this.on.chat?.(this.people.get(m.id)?.name || 'Player', t); }
    else this.on[m.k]?.(m);
  }
  send(m, except) { for (const [id, c] of this.links) if (id !== except && c.open) c.send(m); }
  sendTo(id, m) { const c = this.links.get(id); if (c?.open) c.send(m); }
  /** Something about me: hosts stamp their own id, guests are stamped on arrival. */
  say(m) { this.send(this.host ? { ...m, id: 'host' } : m); }
  close() { this.left = true; this.links.clear(); this.peer?.destroy(); }
}
