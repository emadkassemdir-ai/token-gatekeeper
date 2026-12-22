/** Keyboard, mouse and touch, boiled down to: move, look, jump. */
export class Input {
  constructor(canvas) {
    this.canvas = canvas; this.keys = new Set(); this.on = false;
    this.lookX = 0; this.lookY = 0; this.zoom = 0; this.stick = { x: 0, y: 0 }; this.jump = false; this.idle = 9;
    this.onJump = null; this.onRelease = null; this.onKey = null;
    this.touch = matchMedia('(pointer: coarse)').matches;
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
    addEventListener('keydown', (e) => {
      if (!this.on || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'Space') this.press(); else this.onKey?.(e.code, e);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'Space') this.release(); });
    addEventListener('blur', () => { this.keys.clear(); this.release(); });

    const fingers = new Map(); this.fingers = fingers;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.on) return;
      document.activeElement?.blur?.();
      if (e.pointerType === 'mouse') { fingers.set(e.pointerId, { look: true, x: e.clientX, y: e.clientY }); try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } }
      else {
        this.touch = true; document.body.classList.add('touch');
        const left = e.clientX < innerWidth * 0.45 && ![...fingers.values()].some((f) => f.stick);
        fingers.set(e.pointerId, { stick: left, look: !left, x: e.clientX, y: e.clientY, ox: e.clientX, oy: e.clientY });
        if (left) this.knob(e.clientX, e.clientY, 0, 0);
      }
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (document.pointerLockElement === canvas) { if (this.on) this.look(e.movementX, e.movementY, 0.0026); return; }
      const f = fingers.get(e.pointerId); if (!f) return;
      if (f.stick) {
        let dx = e.clientX - f.ox, dy = e.clientY - f.oy; const d = Math.hypot(dx, dy), k = d > 52 ? 52 / d : 1; dx *= k; dy *= k;
        this.stick = { x: dx / 52, y: dy / 52 }; this.knob(f.ox, f.oy, dx, dy);
      } else this.look(e.clientX - f.x, e.clientY - f.y, e.pointerType === 'mouse' ? 0.005 : 0.0065);
      f.x = e.clientX; f.y = e.clientY;
    });
    const up = (e) => { const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); if (f?.stick) { this.stick = { x: 0, y: 0 }; this.nub?.classList.remove('on'); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', (e) => { if (this.on) { e.preventDefault(); this.zoom += Math.sign(e.deltaY); } }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  look(dx, dy, k) { this.lookX += dx * k; this.lookY += dy * k; this.idle = 0; }
  knob(x, y, dx, dy) { if (!this.nub) return; this.nub.classList.add('on'); this.nub.style.transform = `translate(${x}px,${y}px)`; this.nub.firstChild.style.transform = `translate(${dx}px,${dy}px)`; }
  press() { if (this.on) { this.jump = true; this.onJump?.(); } }
  release() { this.jump = false; this.onRelease?.(); }
  enable(on) {
    this.on = on; this.keys.clear(); this.stick = { x: 0, y: 0 }; this.fingers.clear(); this.nub?.classList.remove('on'); this.release();
    if (!on && document.pointerLockElement) document.exitPointerLock();
  }
  /** Wanted direction relative to the camera: x right, y forward. */
  axis() {
    const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.stick.x, y = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown') - this.stick.y;
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } else if (d < 0.12) x = y = 0;
    return { x, y };
  }
}
