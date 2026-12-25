// How the season ends: in time, or through the rain. Afterwards the isles stay open.
import { JOBS } from './deliveryJobs.js';
import { daysLeft } from './journey.js';
import { DISCOVERIES } from './discoveries.js';
import { FLOAT_COUNT } from './glassFloats.js';

export class StoryEnding {
  constructor(game) {
    this.game = game;
  }

  begin() {
    const { game } = this;
    const { journey } = game;
    const early = daysLeft(journey) > 0;
    journey.finished = early ? 'dry' : 'rain';
    game.weather.forced = early ? 'clear' : null;
    game.save();
    game.audio.chime('ending');
    const minutes = Math.round(journey.seconds / 60);
    game.ui.dialog.openEnding({
      title: early ? 'Dry Feet, Bright Lights' : 'Through the Rain',
      text: early
        ? 'The monsoon came to the edge of the Pelita Isles, saw seven lamps burning, and went around. Forty boats came home that night. Every one of them had a letter for you.'
        : 'The monsoon was already here when the last lamp caught. One by one, forty lost boats turned toward it. Nobody asked how the mail got through. They only asked your name.',
      stats: [
        ['Season', `Day ${journey.day}, ${minutes} min on the road`],
        ['Parcels', `${journey.delivered.length} of ${JOBS.length} delivered`],
        ['Discoveries', `${journey.found.length} of ${DISCOVERIES.length}`],
        ['Glass floats', `${journey.floats.length} of ${FLOAT_COUNT}`],
        ['Distance', `${(journey.metres / 1000).toFixed(1)} km`],
      ],
      close: () => game.ui.hud.toast('The isles are yours to wander. There is still mail.', 'good'),
    });
  }
}
