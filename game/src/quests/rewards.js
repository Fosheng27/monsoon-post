// What good work earns: reputation, courier ranks, and a ladder of things to see, hear and use, each one a short drive away.
import { createHats } from '../actors/courierHats.js';

/** kind: paint, horn, trail and hat are worn one at a time; a rank brings its gift along; gadgets simply work. */
export const LADDER = [
  { id: 'lagoon', at: 100, kind: 'paint', title: 'Lagoon paint', text: 'A fresh coat for the van, on the house.' },
  { id: 'postie', at: 480, kind: 'rank', title: 'Postie', gift: 'A red pennant for the van', text: 'No longer a trainee. Children will point.' },
  { id: 'rooster', at: 700, kind: 'horn', title: 'Rooster horn', text: 'Press H. Gulls hate it. So will everyone else.' },
  { id: 'confetti', at: 950, kind: 'trail', title: 'Confetti exhaust', text: 'Boost, and it is somebody\'s birthday.' },
  { id: 'runner', at: 1200, kind: 'rank', title: 'Road Runner', gift: 'Spring hopper: press F and the van jumps', text: 'Faster than gossip, and nearly as welcome.' },
  { id: 'gullhood', at: 1600, kind: 'hat', title: 'Gull hood', text: 'Taken from a real thief. Think like them.' },
  { id: 'tank', at: 2000, kind: 'gadget', title: 'Big boost tank', text: 'Twin chrome pipes. The boost lasts half as long again.' },
  { id: 'stormrider', at: 2500, kind: 'rank', title: 'Stormrider', gift: 'Night Mail paint, with stars', wear: { paint: 'night' }, text: 'Rain asks you for directions.' },
  { id: 'foghorn', at: 3000, kind: 'horn', title: 'Ship\'s foghorn', text: 'Press H. Reaches gulls twice as far away.' },
  { id: 'rainbow', at: 3500, kind: 'trail', title: 'Rainbow trail', text: 'All the colours of a late delivery.' },
  { id: 'courier', at: 4100, kind: 'rank', title: 'Island Courier', gift: 'A captain\'s hat', wear: { hat: 'captain' }, text: 'Every dog on Pelita knows your engine.' },
  { id: 'magnet', at: 4700, kind: 'gadget', title: 'Letter magnet', text: 'Loose letters fly to the van by themselves.' },
  { id: 'umbrella', at: 5300, kind: 'gadget', title: 'Umbrella', text: 'Hold Space in the air, and the van floats.' },
  { id: 'master', at: 6000, kind: 'rank', title: 'Master of the Mail', gift: 'A golden van', wear: { paint: 'gold' }, text: 'They are thinking about a statue.' },
  { id: 'general', at: 7000, kind: 'rank', title: 'Postmaster General', gift: 'A crown', wear: { hat: 'crown' }, text: 'There is nobody left to salute. Salute yourself.' },
];
export const FIRST_RANK = 'Trainee';

/** What the garage has to choose from. needs is the step of the ladder that opens it. */
export const WARDROBE = {
  paint: [['persimmon', 'Persimmon'], ['lagoon', 'Lagoon', 'lagoon'], ['night', 'Night Mail', 'stormrider'], ['gold', 'Solid gold', 'master']],
  horn: [['classic', 'Classic'], ['rooster', 'Rooster', 'rooster'], ['foghorn', 'Foghorn', 'foghorn']],
  trail: [['flame', 'Flame'], ['confetti', 'Confetti', 'confetti'], ['rainbow', 'Rainbow', 'rainbow'], ['letters', 'Paper Trail', 'letters'], ['bubbles', 'Bubbles', 'bubbles']],
  hat: [['courier', 'Courier cap'], ['gullhood', 'Gull hood', 'gullhood'], ['captain', 'Captain', 'courier'], ['crown', 'Crown', 'general']],
};
export const GADGETS = [['runner', 'Spring hopper', 'F'], ['tank', 'Big boost tank', 'Shift'], ['magnet', 'Letter magnet', ''], ['umbrella', 'Umbrella', 'Space in the air']];
export const NEW_CLOTHES = { paint: 'persimmon', horn: 'classic', trail: 'flame', hat: 'courier' };

/** Seasons begun before reputation was counted get it for everything they already did. */
export const historyWorth = (j) => j.delivered.length * 100 + Object.values(j.stars).reduce((a, b) => a + b, 0) * 40 + j.lit.length * 200
  + (j.found.length + j.cuts.length + j.surprises.length) * 40 + j.gang.won * 80;

export class Rewards {
  constructor(game) {
    this.game = game;
    this.hats = createHats(game.player.model.head);
    this.reset();
  }

  get next() {
    return LADDER.find((s) => !this.has(s.id)) ?? null;
  }

  get rank() {
    return LADDER.filter((s) => s.kind === 'rank' && this.has(s.id)).at(-1)?.title ?? FIRST_RANK;
  }

  has(id) {
    return this.game.journey.rewards.includes(id);
  }

  reset() {
    /** Earned but not yet shown; the van keeps its old coat until the moment comes. */
    this.waiting = [];
    this.still = 0;
    const { journey } = this.game;
    const missed = LADDER.filter((s) => journey.rep >= s.at && !this.has(s.id));
    for (const s of missed) journey.rewards.push(s.id);
    this.welcomeBack = missed.length;
    this.apply();
  }

  /** How far the bar to the next reward is filled. */
  get progress() {
    const { next } = this;
    if (!next) return { next: null, share: 1, left: 0 };
    const from = LADDER[LADDER.indexOf(next) - 1]?.at ?? 0;
    const { rep } = this.game.journey;
    return { next, share: Math.max(0, (rep - from) / (next.at - from)), left: Math.max(0, next.at - rep) };
  }

  add(points, why = null) {
    const { journey, ui } = this.game;
    journey.rep += points;
    ui.hud.rank.gain(points, why);
    // The first gift waits for the first doorstep.
    if (!journey.delivered.length) return;
    while (this.next && journey.rep >= this.next.at) this.earn(this.next);
  }

  earn(step) {
    const { journey } = this.game;
    journey.rewards.push(step.id);
    if (step.kind in NEW_CLOTHES) journey.wear[step.kind] = step.id;
    Object.assign(journey.wear, step.wear);
    this.waiting.push(step);
  }

  wear(kind, id) {
    this.game.journey.wear[kind] = id;
    this.apply();
  }

  /** Dress van and courier the way the journey says. */
  apply() {
    const { van, journey } = this.game;
    const { wear } = journey;
    van.paint.set(wear.paint);
    van.effects.setTrail(wear.trail);
    const hidden = new Set(this.waiting.map((s) => s.id));
    const shown = (id) => this.has(id) && !hidden.has(id);
    van.showTrophies({ flag: shown('postie'), tank: shown('tank'), stars: wear.paint === 'night', gold: wear.paint === 'gold', spring: shown('runner'), magnet: shown('magnet') });
    for (const id in this.hats) this.hats[id].visible = id === wear.hat;
  }

  /** The next thing to unveil: at a stop as a proper moment, on the road as a card in the corner. */
  update(dt) {
    const { game } = this;
    if (this.welcomeBack && game.time > 3) {
      game.ui.hud.banner(this.rank, `${this.welcomeBack} rewards for your work so far. Press G to try them on.`);
      this.welcomeBack = 0;
    }
    if (!this.waiting.length || game.moments.active || game.storm.active || game.gang.active || game.busy || game.firstRound.active) return;
    this.still = Math.abs(game.body.speed) < 3 ? this.still + dt : 0;
    if (this.still > 1.2) return this.unveil();
    if (this.waiting[0].kind === 'rank') return;
    const step = this.waiting.shift();
    this.apply();
    game.audio.chime('discover');
    game.ui.hud.banner(`New: ${step.title}`, `${step.text} G opens the garage.`);
    const p = game.body.position;
    game.celebration.confetti(p.x, p.y + 3, p.z, 40, game.body.velocity);
  }

  /** Everything that is waiting, one moment after another. */
  unveil() {
    this.still = 0;
    for (const step of this.waiting.slice()) this.game.moments.reward(step);
  }

  shown(step) {
    this.waiting = this.waiting.filter((s) => s !== step);
    this.apply();
  }
}

