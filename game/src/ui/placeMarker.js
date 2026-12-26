// The floating label over the person, vehicle or lamp you need next, with an arrow at the edge when it is out of view.
import { Vector3 } from '../../vendor/three.module.min.js';
import { sheet } from './interfaceScale.js';

const SIDE = 88;
const TOP = 104;
const BOTTOM = 78;

export class PlaceMarker {
  constructor(parent) {
    this.root = document.createElement('div');
    this.root.className = 'place';
    this.root.innerHTML = '<div><b></b><span></span></div><i></i>';
    parent.append(this.root);
    [this.name, this.distance] = this.root.querySelectorAll('b, span');
    this.arrow = this.root.querySelector('i');
    this.hud = parent;
    this.point = new Vector3();
    this.inCamera = new Vector3();
  }

  /** HUD panels the label must not hide behind, in sheet pixels. */
  panels() {
    if (this.boxes && this.boxesFor === `${sheet.width}/${sheet.height}/${this.age >> 3}`) return this.boxes;
    this.boxesFor = `${sheet.width}/${sheet.height}/${this.age >> 3}`;
    this.boxes = ['.task', '.clock', '.minimap', '.purse', '.speed', '.boost', '.toasts'].map((s) => this.hud.querySelector(s)).filter((e) => e.offsetWidth)
      .map((e) => ({ left: e.offsetLeft, top: e.offsetTop, right: e.offsetLeft + e.offsetWidth, bottom: e.offsetTop + e.offsetHeight }));
    return this.boxes;
  }

  update(game, text) {
    this.age = (this.age ?? 0) + 1;
    const { goal } = game.navigation;
    const show = !!goal && !game.busy && goal.distance > 3.2 && !goal.unmarked;
    this.root.classList.toggle('on', show);
    if (!show) return;
    const spot = goal.mark ?? goal;
    this.point.set(spot.x, spot.top, spot.z);
    this.inCamera.copy(this.point).applyMatrix4(game.camera.matrixWorldInverse);
    const behind = this.inCamera.z > -0.5;
    this.point.project(game.camera);
    const { width, height } = sheet;
    let x = (this.point.x * 0.5 + 0.5) * width;
    let y = (0.5 - this.point.y * 0.5) * height;
    // A tall tower ahead may have its lamp above the picture; the label then hangs over the tower itself.
    const towerAhead = !behind && (goal.kind === 'door' || goal.mark) && goal.distance > 60 && y < 0 && x > SIDE && x < width - SIDE;
    const outside = !towerAhead && (behind || x < 0 || x > width || y < 0 || y > height);
    if (outside) {
      // Slide along the line from the middle of the view to the edge.
      let [dx, dy] = [this.inCamera.x, behind ? -Math.abs(this.inCamera.x) * 0.25 - 0.01 : -this.inCamera.y];
      const reach = Math.min((width / 2 - SIDE) / Math.max(Math.abs(dx), 1e-4), (height / 2 - BOTTOM - 40) / Math.max(Math.abs(dy), 1e-4));
      [dx, dy] = [dx * reach, dy * reach];
      x = width / 2 + dx;
      y = height / 2 + dy;
    }
    x = Math.min(width - SIDE, Math.max(SIDE, x));
    y = Math.min(height - BOTTOM, Math.max(TOP, y));
    for (const b of this.panels()) {
      if (x + SIDE < b.left || x - SIDE > b.right || y + 12 < b.top || y - 56 > b.bottom) continue;
      if (b.top < height / 2) y = b.bottom + 64;
      else y = b.top - 14;
    }
    // What a banner says matters more than where the goal is.
    const said = this.hud.querySelector('.banner.on');
    if (said && Math.abs(x - width / 2) < said.offsetWidth / 2 + SIDE && y < height * 0.5) return void this.root.classList.remove('on');
    this.root.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    const turn = outside ? Math.atan2(this.inCamera.x, behind ? -0.01 : this.inCamera.y) : Math.PI;
    this.root.classList.toggle('edge', outside);
    this.arrow.style.transform = `rotate(${turn.toFixed(3)}rad)`;
    if (this.name.textContent !== goal.label) this.name.textContent = goal.label;
    if (this.distance.textContent !== text) this.distance.textContent = text;
  }
}
