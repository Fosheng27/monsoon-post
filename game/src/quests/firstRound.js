// The first round: five lessons at full speed, from the lighthouse lane to the first doorstep.

export const FIRST_JOB = 'matches';
export const FIRST_LIGHT = 'tallow';
/** Where a new season opens: on this road, this many samples along, pointing at the town. */
const OPENING = { road: 'Tallow Lane', index: 62 };

/** Facts are read from the journey, so a player who does things in another order simply gets ahead. */
const LESSONS = [
  { label: 'Drive with W', done: (g, j) => j.metres > 25 },
  { label: 'Boost with Shift', done: (g, j) => j.lesson.boosted },
  { label: 'Jump a ramp', done: (g, j) => j.lesson.jumped || j.gang.met > 0 },
  { label: 'Meet the Gull Gang', done: (g, j) => j.gang.met > 0 && !g.gang.active },
  { label: 'Stop and deliver with E', done: (g, j) => j.delivered.length > 0 },
];

export class FirstRound {
  constructor(game) {
    this.game = game;
    /** Ramps already driven past. */
    this.passed = new Set();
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
    return this.active ? { step, count: LESSONS.length, last: step === 3 && !this.state.jumped ? null : LESSONS[step - 1]?.label ?? null, now: LESSONS[step].label } : null;
  }

  /** Two of the lessons have words of their own; the others are what the task card says anyway. */
  get instruction() {
    const { game, state } = this;
    if (!this.active || game.mode !== 'van' || game.ui.dialog.isOpen) return null;
    if (state.step === 0) return { id: 'drive', text: 'Hold [W] to drive. Steer with [A] and [D]' };
    if (state.step === 1) return { id: 'boost', text: 'Hold [Shift] to BOOST!' };
    if (state.step === 2 && this.rampAhead) return { id: 'jump', text: 'Jump the striped ramp ahead!' };
    return null;
  }

  /** Is there a ramp in front of the van? One that has been driven past is not asked for again. */
  get rampAhead() {
    const { van, collision } = this.game;
    return collision.ramps.some((r) => {
      const [dx, dz] = [r.x - van.position.x, r.z - van.position.z];
      const away = Math.hypot(dx, dz);
      if (away < 14) this.passed.add(r);
      return away < 85 && !(this.passed.has(r) && away > 14) && dx * Math.sin(van.yaw) + dz * Math.cos(van.yaw) > away * 0.75;
    });
  }

  /** In the van, engine warm, first parcel on the roof: the round starts with driving, not with walking. */
  open() {
    const { game } = this;
    const { journey, roads, van } = game;
    const road = roads.roads.find((r) => r.id === OPENING.road);
    const p = road.points[OPENING.index];
    van.place(p.x, p.z, Math.atan2(-p.dx, -p.dz));
    game.mode = 'van';
    journey.bag.push({ id: FIRST_JOB, worth: 100, age: 0, raided: false });
    journey.tracked = `deliver:${FIRST_JOB}`;
    game.chase.snapTo(van.position, van.yaw);
    game.afterBagChange();
    game.stunts.boost = 1;
    game.ui.hud.banner('First parcel aboard', 'Dry matches for Bramble Sook. Do not dawdle!');
  }

  skip() {
    this.state.over = true;
  }

  restart() {
    this.passed.clear();
    this.game.journey.lesson = { ...this.game.journey.lesson, step: 0, over: false, boosted: false, jumped: false };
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
    game.save();
  }
}
