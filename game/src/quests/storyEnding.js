// How the season ends: the lamp catches, the isles say thank you one by one, and the last letter adds everything up.
import { COURIER_NAME } from '../places/townSpirit.js';
import { regionById } from '../world/regions.js';
import { ISLANDERS, JOBS, jobById } from './deliveryJobs.js';
import { DISCOVERIES } from './discoveries.js';
import { FLOAT_COUNT } from './glassFloats.js';
import { daysLeft } from './journey.js';
import { STAMPS } from './stampBook.js';

/** What each place has to say, to a stranger and to a friend. */
const THANKS = {
  town: 'The kettle is on. It will always be on.', terraces: 'First bowl of the new rice is yours.', jungle: 'I have named a moss after you. A handsome one.',
  pass: 'Forty kites up tonight, and every one has your name on.', mangroves: 'Hm. Not bad. Not bad at all.', beach: 'Forty boats home! Count them, my friend!', harbour: 'Big Mantis is waving. I am making her wave.',
};

export class StoryEnding {
  constructor(game) {
    this.game = game;
  }

  begin() {
    const { game } = this;
    const { journey } = game;
    const early = daysLeft(journey) > 0;
    journey.finished = early ? 'dry' : 'rain';
    game.weather.forced = 'clear';
    journey.hour = 18.4;
    game.world.spirit.refresh(journey);
    game.fame.refresh();
    game.save();
    game.audio.chime('ending');
    // The four places that know the courier best come first to mind.
    const known = Object.keys(ISLANDERS).map((id) => [id, journey.delivered.filter((d) => jobById(d).to === id).length]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    for (const [id, n] of known) {
      game.moments.regionLit({
        name: regionById(id).name, spot: game.world.spots[id], length: 3.8,
        title: regionById(id).name, news: `${ISLANDERS[id].name}: \u201c${THANKS[id]}\u201d${n ? `  ${n} ${n > 1 ? 'parcels' : 'parcel'}` : ''}`,
      });
    }
    game.moments.then(() => this.letter(early));
  }

  letter(early) {
    const { game } = this;
    const { journey, rewards } = game;
    const minutes = Math.round(journey.seconds / 60);
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const stars = Object.values(journey.stars).reduce((a, b) => a + b, 0);
    const lines = [
      ['Rank', rewards.rank],
      ['Season', `Day ${journey.day}, ${minutes} min on the road`],
      ['Parcels', `${journey.delivered.length} of ${JOBS.length}, ${count(stars, 'star', 'stars')}`],
      ['Gull Gang', `beaten ${count(journey.gang.won, 'time', 'times')}`],
      journey.records.score && ['Best delivery', `${journey.records.score.toLocaleString('en')} points`],
      ['Best combo', journey.bestCombo.toLocaleString('en')],
      ['Outran the monsoon', journey.records.monsoon ? `in ${journey.records.monsoon.toFixed(1)} s` : 'just about'],
      ['Stamps', `${journey.stamps.length} of ${STAMPS.length}`],
      ['Discoveries', `${journey.found.length} of ${DISCOVERIES.length}, ${journey.floats.length} of ${FLOAT_COUNT} floats`],
      ['Distance', `${(journey.metres / 1000).toFixed(1)} km`],
    ].filter(Boolean);
    game.celebration.releaseLanterns(game.field, game.body.position.x, game.body.position.z, 70, 3);
    game.audio.fanfare(3);
    game.ui.dialog.openEnding({
      title: early ? 'Dry Feet, Bright Lights' : 'Through the Rain',
      text: early
        ? `Dear ${COURIER_NAME}, the monsoon chased you to the very edge of the isles, saw seven lamps burning, and went around. Forty boats came home that night. Every one of them had a letter for you.`
        : `Dear ${COURIER_NAME}, the monsoon was already here when the last lamp caught. One by one, forty lost boats turned toward it. Nobody asked how the mail got through. They only asked your name.`,
      stats: lines,
      close: () => {
        game.rewards.add(600, 'the monsoon beaten');
        game.ui.hud.toast('The isles are yours. There is still mail, and the monsoon will race you again from Old Tallow Light.', 'good');
      },
    });
  }
}
