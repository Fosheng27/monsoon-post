// One to three stars for every delivery: one each for speed, care and style, and what a drawer full of them earns.
import { JOBS, jobById } from './deliveryJobs.js';

export const STAR_COINS = [0, 0, 8, 20];
/** Collect this many stars, and the van shows it. */
export const PRIZES = [
  { id: 'flag', stars: 5, title: 'Courier\'s pennant', text: 'A long red pennant for the van, so everybody knows who is late and why.' },
  { id: 'tank', stars: 12, title: 'Bigger boost tank', text: 'Twin chrome pipes. The boost now lasts half as long again.' },
  { id: 'gold', stars: 22, title: 'Golden arrow', text: 'Gold stripes and a violet flame. The gulls will hear about this.' },
];

export class StarRating {
  constructor(game) {
    this.game = game;
  }

  get total() {
    return Object.values(this.game.journey.stars).reduce((a, b) => a + b, 0);
  }

  has(id) {
    return this.total >= PRIZES.find((p) => p.id === id).stars;
  }

  /** The targets are set when a parcel is first carried, from where the courier then stands. */
  prepare(parcel) {
    if (parcel.par) return parcel;
    const { roads, world, body, journey } = this.game;
    const metres = roads.findRoute(body.position, world.spots[jobById(parcel.id).to]).length * 4;
    return Object.assign(parcel, { time: 0, knocks: 0, style: 0, par: Math.round((17 + metres / 16.5 + 45 * (journey.bag.length - 1)) / 5) * 5, wow: Math.round((450 + metres * 0.7) / 50) * 50 });
  }

  tracked() {
    const { journey, navigation } = this.game;
    return journey.bag.find((b) => navigation.task?.id === `deliver:${b.id}`) ?? null;
  }

  addStyle(points) {
    const parcel = this.tracked() ?? this.game.gang.parcel;
    if (parcel) this.prepare(parcel).style += points;
  }

  knock(force, landing) {
    if (landing || force < 3.6) return;
    for (const parcel of this.game.journey.bag) if (!parcel.stolen) this.prepare(parcel).knocks++;
  }

  /** Every parcel aboard is on the clock, but the clock stops while thieves are about. */
  update(dt) {
    for (const parcel of this.game.journey.bag) {
      this.prepare(parcel);
      if (!this.game.gang.active) parcel.time += dt;
    }
  }

  judge(parcel) {
    this.prepare(parcel);
    const speed = parcel.time <= parcel.par;
    const care = !parcel.ransom && parcel.knocks <= 2 && parcel.worth >= 80;
    const style = parcel.style >= parcel.wow;
    return { speed, care, style, stars: Math.max(1, [speed, care, style].filter(Boolean).length) };
  }

  /** The little line on the task card while a parcel is on its way. */
  live() {
    const parcel = this.tracked();
    if (!parcel?.par) return null;
    const { care } = this.judge(parcel);
    const left = Math.ceil(parcel.par - parcel.time);
    return [
      { on: left > 0, text: left > 0 ? `${left} s` : 'late' },
      { on: care, text: care ? 'no crashes' : 'dented' },
      { on: parcel.style >= parcel.wow, text: `${Math.min(parcel.style, parcel.wow)}/${parcel.wow}` },
    ];
  }

  /** Write the stars down and hand out whatever they have just earned. */
  award(parcel) {
    const { journey, ui, van } = this.game;
    const result = this.judge(parcel);
    const before = this.total;
    journey.stars[parcel.id] = result.stars;
    const prize = PRIZES.find((p) => before < p.stars && this.total >= p.stars) ?? null;
    van.showTrophies(this);
    if (prize) setTimeout(() => ui.hud.banner(prize.title, prize.text), 3600);
    const next = PRIZES.find((p) => this.total < p.stars);
    return { ...result, coins: STAR_COINS[result.stars], prize, next: next ? `${next.stars - this.total} more stars: ${next.title}` : `${this.total} of ${JOBS.length * 3} stars` };
  }
}
