// One to three stars for every delivery: one each for speed, care and style, and what a drawer full of them earns.
import { JOBS, jobById } from './deliveryJobs.js';

export const STAR_COINS = [0, 0, 8, 20];
export class StarRating {
  constructor(game) {
    this.game = game;
  }

  get total() {
    return Object.values(this.game.journey.stars).reduce((a, b) => a + b, 0);
  }

  /** The targets are set when a parcel is first carried, from where the courier then stands. */
  prepare(parcel) {
    if (parcel.par) return parcel;
    const { roads, world, body, journey } = this.game;
    const metres = roads.findRoute(body.position, world.spots[jobById(parcel.id).to]).length * 4;
    return Object.assign(parcel, { metres, time: 0, knocks: 0, style: 0, par: Math.round((17 + metres / 16.5 + 45 * (journey.bag.length - 1)) / 5) * 5, wow: Math.round((700 + metres) / 50) * 50 });
  }

  /** A road chosen from the panel sets its own targets. */
  fitTo(parcel, metres, seconds) {
    this.prepare(parcel);
    Object.assign(parcel, { metres, par: Math.round((seconds * 1.12 + 11 + 45 * (this.game.journey.bag.length - 1)) / 5) * 5, wow: Math.round((700 + metres) / 50) * 50 });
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
      if (!this.game.gang.active && !this.game.lampRuns.run && !this.game.storm.active) parcel.time += dt;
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
      { on: care, text: !care ? 'dented' : parcel.knocks ? `${parcel.knocks} of 2 bumps` : 'no crashes' },
      { on: parcel.style >= parcel.wow, text: `${Math.min(parcel.style, parcel.wow)}/${parcel.wow}` },
    ];
  }

  /** Write the stars down, and work out everything the finish has to show. */
  award(parcel) {
    const { journey } = this.game;
    const result = this.judge(parcel);
    journey.stars[parcel.id] = result.stars;
    const { speed, care, style } = result;
    const left = parcel.par - parcel.time;
    const score = Math.round(result.stars * 300 + parcel.style + Math.max(0, left) * 10 + parcel.worth * 2);
    const pace = Math.round((parcel.metres / Math.max(8, parcel.time)) * 3.6);
    const best = journey.records;
    // One new record is news; the most telling one gets the ribbon.
    const record = result.stars < 2 ? null : !best.score ? `First in your book: ${score.toLocaleString('en')} points` : score > best.score ? 'NEW RECORD: best delivery' : pace > (best.pace ?? 0) ? `NEW RECORD: fastest round, ${pace} km/h` : null;
    best.score = Math.max(best.score ?? 0, score);
    if (pace < 160) best.pace = Math.max(best.pace ?? 0, pace);
    const goals = [
      { won: speed, text: speed ? `${Math.floor(left)} s to spare` : `${Math.ceil(-left)} s late` },
      { won: care, text: care ? 'no dents' : 'dented' },
      { won: style, text: `${parcel.style.toLocaleString('en')} style` },
    ];
    return { ...result, coins: STAR_COINS[result.stars], score, record, goals };
  }
}
