// Notices when nobody is getting anywhere, and offers one piece of help. T asks for it again at any time.
import { helpFor } from './nextStep.js';

const PATIENCE = 40;

export class GentleHints {
  constructor(game) {
    this.game = game;
    this.reset('');
  }

  reset(key) {
    this.key = key;
    this.closest = Infinity;
    this.quiet = 0;
    this.offered = false;
  }

  show() {
    this.game.ui.hud.help(helpFor(this.game.step));
    this.quiet = 0;
    this.offered = true;
  }

  update(dt) {
    // Mid-chase nobody has time to read, and losing ground is part of it.
    if (this.game.gang.active) return this.reset('');
    const { step, navigation, journey } = this.game;
    const key = `${step.id}/${navigation.task?.id}/${journey.bag.length}/${this.game.mode}`;
    if (key !== this.key) this.reset(key);
    // Getting at least four metres nearer than ever before counts as progress.
    const distance = navigation.distance ?? Infinity;
    if (distance < this.closest - 4) {
      this.closest = distance;
      this.quiet = 0;
      this.offered = false;
    }
    this.quiet += dt;
    if (this.quiet > PATIENCE && !this.offered) this.show();
  }
}
