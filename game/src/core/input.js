// Keyboard and mouse. Movement is read as held keys; actions are read as single presses.
export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.zoom = 0;
    this.locked = false;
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
    document.addEventListener('pointerlockchange', () => (this.locked = document.pointerLockElement === canvas));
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
    if (!document.pointerLockElement) this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  release() {
    if (document.pointerLockElement) document.exitPointerLock();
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
