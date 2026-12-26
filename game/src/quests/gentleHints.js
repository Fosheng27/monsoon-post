// Notices when nobody is getting anywhere, and offers one piece of help. T asks for it again at any time.
import { helpFor } from './nextStep.js';

const PATIENCE = 40;

const HINTS = {
  foot: '<kbd>W A S D</kbd> walk &nbsp; <kbd>Shift</kbd> run &nbsp; <kbd>Space</kbd> jump &nbsp; <kbd>E</kbd> act &nbsp; <kbd>M</kbd> chart',
  van: '<kbd>W</kbd> <kbd>S</kbd> go and brake &nbsp; <kbd>A</kbd> <kbd>D</kbd> steer &nbsp; <kbd>Shift</kbd> boost &nbsp; <kbd>Space</kbd> drift &nbsp; <kbd>H</kbd> horn',
  flight: '<kbd>A</kbd> <kbd>D</kbd> steer &nbsp; <kbd>W</kbd> climb, <kbd>S</kbd> sink &nbsp; After the leap: <kbd>W</kbd> dive, <kbd>S</kbd> float',
  boat: '<kbd>W</kbd> <kbd>S</kbd> throttle &nbsp; <kbd>A</kbd> <kbd>D</kbd> steer &nbsp; <kbd>Shift</kbd> boost &nbsp; Come in slowly to land',
};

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

  /** The keys of whatever you just climbed into, once. */
  keysFor(mode) {
    const { game } = this;
    if (this.hinted && this.hinted !== mode) game.ui.hud.find('.hint').classList.remove('on');
    this.hinted = mode;
    if (game.journey.learned.includes(mode)) return;
    game.journey.learned.push(mode);
    game.ui.hud.hint(HINTS[mode]);
  }
}
