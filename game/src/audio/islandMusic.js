// A quiet generative tune: plucked metal bars and a slow drone that follow the time of day and the road.
const SCALES = { day: [0, 2, 4, 7, 9], dusk: [0, 2, 3, 7, 9], night: [0, 3, 5, 7, 10] };
const PHRASES = [[0, 2, 4, 2, 5, 4, 2, 0], [4, 3, 2, 0, 2, 3, 5, 4], [0, 4, 7, 5, 4, 2, 4, 0], [7, 5, 4, 5, 2, 4, 0, 2]];

export class IslandMusic {
  constructor(context, output) {
    this.context = context;
    this.level = 0.6;
    this.bus = context.createGain();
    this.bus.gain.value = 0.6;
    const echo = context.createDelay(1);
    echo.delayTime.value = 0.42;
    const feedback = context.createGain();
    feedback.gain.value = 0.36;
    this.bus.connect(output);
    this.bus.connect(echo);
    echo.connect(feedback).connect(echo);
    feedback.connect(output);
    this.next = context.currentTime + 1.5;
    this.step = 0;
    this.phrase = PHRASES[0];
  }

  note(degree, scale, octave, at, length, level) {
    const c = this.context;
    const n = scale.length;
    const semitone = scale[((degree % n) + n) % n] + 12 * Math.floor(degree / n);
    const f = 220 * octave * 2 ** (semitone / 12);
    for (const [ratio, share, fade] of [[1, 1, 1], [2.76, 0.28, 0.35], [5.4, 0.1, 0.16]]) {
      const o = c.createOscillator();
      o.frequency.value = f * ratio;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(level * share, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + length * fade);
      o.connect(g).connect(this.bus);
      o.start(at);
      o.stop(at + length * fade + 0.05);
    }
  }

  /** A slow tune in full voice over held chords, for a lamp relit. */
  swell(notes) {
    const c = this.context;
    const tune = [0, 2, 4, 7, 6, 4, 5, 7, 9, 7, 5, 4, 7, 9, 10, 12, 11, 9, 7, 9, 12, 10, 9, 14];
    const chords = [0, 3, 4, 0, 2, 3];
    const start = c.currentTime + 1.3;
    for (let i = 0; i < notes; i++) {
      const at = start + i * 0.4;
      const loud = 0.07 + 0.05 * (i / notes);
      this.note(tune[i], SCALES.day, 1, at, 2, loud);
      this.note(tune[i] + 2, SCALES.day, 1, at + 0.02, 1.4, loud * 0.4);
      if (i % 4 === 0) for (const k of [0, 2, 4]) this.note(chords[(i / 4) % 6] + k, SCALES.day, 0.5, at, 3.2, loud * 0.8);
    }
    this.next = start + notes * 0.4 + 1.2;
  }

  update(night, gloom, riding) {
    this.bus.gain.value = this.level;
    const c = this.context;
    if (this.next < c.currentTime - 1) this.next = c.currentTime + 0.1;
    while (this.next < c.currentTime + 0.3) {
      const scale = night > 0.6 ? SCALES.night : gloom > 0.4 || night > 0.1 ? SCALES.dusk : SCALES.day;
      const beat = this.step % 8;
      const bar = Math.floor(this.step / 8);
      if (beat === 0) {
        if (bar % 2 === 0) this.phrase = PHRASES[Math.floor(Math.random() * PHRASES.length)];
        this.note(bar % 4 < 2 ? 0 : 3, scale, 0.5, this.next, 3.4, 0.1);
      }
      const resting = bar % 6 > 3;
      if (!resting && Math.random() < (riding ? 0.82 : 0.62)) this.note(this.phrase[beat], scale, 1, this.next, 1.5, 0.06);
      if (riding && !resting && beat % 2 === 1) this.note(this.phrase[(beat + 3) % 8] + 5, scale, 1, this.next, 0.7, 0.022);
      this.next += riding ? 0.235 : 0.34;
      this.step++;
    }
  }
}
