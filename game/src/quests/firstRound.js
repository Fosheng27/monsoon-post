// The first round: eight small lessons, one at a time, from the post office door to the first relit lamp.
import { ISLANDERS } from './deliveryJobs.js';

export const FIRST_JOB = 'matches';
export const FIRST_LIGHT = 'tallow';

/** Facts are read from the journey, so a player who does things in another order simply gets ahead. */
const LESSONS = [
  { label: 'Walk to Wenna at the post office', done: (g, j) => nearCounter(g) || j.lesson.talked },
  { label: 'Press E to talk', done: (g, j) => j.lesson.talked },
  { label: 'Choose a parcel', done: (g, j) => j.bag.length > 0 },
  { label: 'Get into the van with E', done: (g, j) => j.bag.length > 0 && g.mode === 'van' },
  { label: 'Follow the blue line', done: (g, j) => j.bag.length > 0 && g.navigation.task?.kind === 'deliver' && g.navigation.goal?.kind === 'person' && toGoal(g) < 24 },
  { label: 'Stop at the marker and deliver with E', done: (g, j) => j.delivered.length > 0 },
  { label: 'Use the oil to relight a lighthouse', done: (g, j) => j.lit.length > 0 },
  { label: 'Open the chart with M', done: (g, j) => j.lit.length > 0 && g.ui.map.isOpen },
];

const toGoal = ({ navigation: { goal }, body: { position: p } }) => Math.hypot(goal.x - p.x, goal.z - p.z);

function nearCounter({ world, body: { position: p } }) {
  return Object.keys(ISLANDERS).some((region) => Math.hypot(world.spots[region].x - p.x, world.spots[region].z - p.z) < 5);
}

export class FirstRound {
  constructor(game) {
    this.game = game;
  }

  get state() {
    return this.game.journey.lesson;
  }

  get active() {
    return !this.state.over;
  }

  /** What the task card shows: how far along, what was just ticked and what comes now. */
  get progress() {
    const { step } = this.state;
    return this.active ? { step, count: LESSONS.length, last: LESSONS[step - 1]?.label ?? null, now: LESSONS[step].label } : null;
  }

  /** The last lesson has no task of its own, so it writes its own line on the card. */
  get instruction() {
    if (!this.active || this.state.step < LESSONS.length - 1 || this.game.ui.dialog.isOpen) return null;
    return { id: 'chart', text: 'Choose your own round: press [M] for the chart' };
  }

  skip() {
    this.state.over = true;
  }

  restart() {
    this.game.journey.lesson = { step: 0, talked: false, over: false };
  }

  /** The post office was visited. */
  talked() {
    this.state.talked = true;
  }

  /** A first parcel is worth a first lamp: point at the nearest one. */
  delivered() {
    const { journey } = this.game;
    if (this.active && !journey.lit.length && !journey.bag.length) journey.tracked = `light:${FIRST_LIGHT}`;
  }

  update() {
    if (!this.active) return;
    const { game, state } = this;
    let reached = LESSONS.length;
    while (reached > state.step && !LESSONS[reached - 1].done(game, game.journey)) reached--;
    if (reached <= state.step) return;
    state.step = reached;
    game.audio.chime('lesson');
    game.ui.hud.tickLesson();
    if (reached < LESSONS.length) return;
    state.over = true;
    game.ui.hud.toast('First round done. The isles are yours', 'good');
    game.save();
  }
}
