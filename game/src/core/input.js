// Keyboard and mouse. Movement is read as held keys; actions are read as single presses.
export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 0;
    this.locked = false;
    /** Does the game want the mouse now, and did the game itself just let go of it? */
    this.wanted = false;
    this.lettingGo = false;
    /** Called when the player, not the game, frees the mouse with Esc. */
    this.onFreed = null;
    this.canvas = canvas;
    this.dragging = false;
    this.lastLook = -10;
    addEventListener('keydown', (e) => {
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('mousedown', () => {
      this.dragging = true;
      this.grab();
    });
    addEventListener('mouseup', () => (this.dragging = false));
    document.addEventListener('pointerlockchange', () => this.lockChanged());
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.dragging) return;
      this.lookX += e.movementX;
      this.lookY += e.movementY;
      if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) this.lastLook = performance.now() / 1000;
    });
    addEventListener('wheel', (e) => (this.zoom += Math.sign(e.deltaY)), { passive: true });
  }

  /** Take the mouse for looking around. Browsers may refuse; then dragging still works. */
  grab() {
    this.wanted = true;
    if (!document.pointerLockElement) this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  release() {
    this.wanted = false;
    if (!document.pointerLockElement) return;
    this.lettingGo = true;
    document.exitPointerLock();
  }

  /** Locks arrive late: a talk may open or close before the browser has answered. Put things right when it does. */
  lockChanged() {
    this.locked = document.pointerLockElement === this.canvas;
    const byGame = this.lettingGo;
    this.lettingGo = false;
    if (this.locked && !this.wanted) this.release();
    else if (!this.locked && this.wanted && byGame) this.grab();
    else if (!this.locked && this.wanted) setTimeout(() => !this.locked && this.wanted && this.onFreed?.(), 150);
  }

  axis(negative, positive) {
    const down = (codes) => codes.some((c) => this.held.has(c));
    return (down(positive) ? 1 : 0) - (down(negative) ? 1 : 0);
  }

  get turn() {
    return this.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
  }

  get drive() {
    return this.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
  }

  hit(code) {
    return this.pressed.has(code);
  }

  endFrame() {
    this.pressed.clear();
    this.lookX = this.lookY = this.zoom = 0;
  }
}
