// Every sound, synthesised live: engine, surf, rain, wind, gulls, frogs, thunder, footsteps and chimes.
import { clamp, lerp } from '../core/mathTools.js';
import { IslandMusic } from './islandMusic.js';

const CHIMES = {
  take: [[523, 0], [784, 0.09]], deliver: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.32]], light: [[196, 0], [294, 0.25], [392, 0.5], [587, 0.8], [784, 1.15], [1175, 1.6]],
  discover: [[440, 0], [660, 0.12], [880, 0.24], [1320, 0.42]], float: [[1175, 0], [1568, 0.07]], tick: [[880, 0]], lesson: [[784, 0], [1175, 0.1]], bell: [[660, 0], [660, 0.5]],
  ending: [[262, 0], [392, 0.3], [523, 0.6], [659, 0.9], [784, 1.2], [1047, 1.6], [1319, 2.1]],
};

export class Soundscape {
  constructor() {
    this.context = null;
    this.volume = 0.7;
    this.musicLevel = 0.6;
    this.gullTimer = 3;
    this.frogTimer = 2;
  }

  /** Browsers only allow sound after a click, so this runs when the game starts. */
  start() {
    if (this.context) return;
    const c = (this.context = new AudioContext());
    this.master = c.createGain();
    this.master.gain.value = this.volume;
    const limiter = c.createDynamicsCompressor();
    this.master.connect(limiter).connect(c.destination);
    const length = c.sampleRate * 3;
    this.noise = c.createBuffer(1, length, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) d[i] = Math.random() * 2 - 1;
    this.surf = this.noiseLoop('lowpass', 520, 0.4);
    this.wind = this.noiseLoop('bandpass', 340, 0.7);
    this.rain = this.noiseLoop('highpass', 2400, 0.3);
    this.road = this.noiseLoop('lowpass', 240, 0.6);
    this.engine = this.buildEngine();
    this.music = new IslandMusic(c, this.master);
    this.music.level = this.musicLevel;
  }

  noiseLoop(type, frequency, q) {
    const c = this.context;
    const source = c.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = c.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return { gain, filter };
  }

  buildEngine() {
    const c = this.context;
    const gain = c.createGain();
    gain.gain.value = 0;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const voices = [['sawtooth', 1, 0.5], ['square', 0.5, 0.34], ['triangle', 2.01, 0.25]].map(([type, ratio, level]) => {
      const o = c.createOscillator();
      o.type = type;
      const g = c.createGain();
      g.gain.value = level;
      o.connect(g).connect(filter);
      o.start();
      return { o, ratio };
    });
    filter.connect(gain).connect(this.master);
    return { gain, filter, voices };
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  setMusic(v) {
    this.musicLevel = v;
    if (this.music) this.music.level = v;
  }

  tone(frequency, delay, length, level, type = 'sine', bend = 1) {
    const c = this.context;
    if (!c) return;
    const at = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(frequency, at);
    o.frequency.exponentialRampToValueAtTime(frequency * bend, at + length);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + length);
    o.connect(g).connect(this.master);
    o.start(at);
    o.stop(at + length + 0.05);
  }

  burst(frequency, length, level, type = 'lowpass') {
    const c = this.context;
    if (!c) return;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    const g = c.createGain();
    g.gain.setValueAtTime(level, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + length);
    s.connect(f).connect(g).connect(this.master);
    s.start(0, Math.random() * 2);
    s.stop(c.currentTime + length);
  }

  chime(name) {
    if (name === 'horn') for (const f of [370, 466]) this.tone(f, 0, 0.42, 0.12, 'square');
    else if (name === 'door') this.burst(300, 0.16, 0.5);
    else for (const [f, delay] of CHIMES[name] ?? []) {
      this.tone(f, delay, 0.9, 0.16);
      this.tone(f * 2.76, delay, 0.3, 0.035);
    }
  }

  /** The van's own voice, whichever is fitted. */
  horn(id = 'classic') {
    if (id === 'rooster') {
      const notes = [[620, 0, 0.13, 1.15], [780, 0.14, 0.12, 1.1], [980, 0.27, 0.6, 0.62]];
      for (const [f, at, length, bend] of notes) for (const [k, type] of [[1, 'sawtooth'], [2.01, 'triangle']]) this.tone(f * k, at, length, 0.08 / k, type, bend);
    } else if (id === 'foghorn') {
      for (const [f, level] of [[78, 0.3], [117, 0.16], [156, 0.12], [79.5, 0.2]]) this.tone(f, 0, 1.5, level, 'sawtooth', 0.93);
    } else this.chime('horn');
  }

  /** A star lands: each one higher and brighter than the last. */
  star(i) {
    const f = [523, 659, 1047][i];
    this.tone(f, 0, 0.7, 0.2, 'triangle');
    this.tone(f * 2, 0.02, 0.5, 0.1);
    this.tone(f * 1.5, 0.05, 0.5, 0.07);
    this.burst(2600, 0.12, 0.16, 'highpass');
    this.tone(120, 0, 0.16, 0.25, 'sine', 0.5);
  }

  /** Brass: a flourish for a gift, a longer one for a win, the whole band for a promotion. */
  fanfare(level) {
    const tune = [[392, 0, 0.13], [523, 0.12, 0.13], [659, 0.24, 0.13], [784, 0.36, 0.5], [659, 0.62, 0.13], [784, 0.74, 0.13], [1047, 0.86, 1]].slice(0, [0, 4, 4, 7][level]);
    for (const [f, at, length] of tune) {
      this.tone(f, at, length, 0.085, 'sawtooth');
      this.tone(f * 0.5, at, length, 0.06, 'square');
      if (level > 1) this.tone(f * 1.26, at, length, 0.035, 'sawtooth');
    }
    if (level > 2) for (let i = 0; i < 10; i++) this.burst(300, 0.05 + i * 0.012, 0.05);
  }

  /** The sea draws a long breath. */
  waveRises() {
    this.tone(38, 0, 3.2, 0.4, 'sine', 1.9);
    this.tone(57, 0.2, 3, 0.2, 'triangle', 1.7);
    this.burst(420, 3, 0.4);
    this.burst(1500, 2.6, 0.12, 'bandpass');
  }

  waveBreaks() {
    this.burst(700, 2.4, 0.8);
    this.burst(2400, 1.8, 0.3, 'highpass');
    this.tone(60, 0, 0.9, 0.4, 'sine', 0.5);
  }

  /** Lightning close by. */
  crack() {
    this.burst(4200, 0.12, 0.55, 'highpass');
    this.burst(160, 1.4, 0.9);
    this.tone(70, 0, 0.5, 0.35, 'sine', 0.4);
  }

  /** A rubber stamp on good paper. */
  stamp() {
    this.tone(150, 0, 0.12, 0.3, 'sine', 0.5);
    this.burst(900, 0.07, 0.25);
    this.tone(1319, 0.08, 0.35, 0.07);
  }

  /** Boots sound different on planks, tarmac, sand, grass and in the shallows. */
  footstep(speed, surface) {
    const loud = 0.8 + speed * 0.09;
    if (surface === 'wood') {
      this.tone(150 + Math.random() * 30, 0, 0.09, 0.07 * loud, 'triangle', 0.6);
      this.burst(900, 0.05, 0.05 * loud);
    } else if (surface === 'water') this.burst(1500 + Math.random() * 500, 0.16, 0.12 * loud, 'bandpass');
    else if (surface === 'sand') this.burst(2600, 0.12, 0.035 * loud, 'bandpass');
    else if (surface === 'road') this.burst(760 + Math.random() * 160, 0.06, 0.1 * loud);
    else this.burst(3600, 0.1, 0.03 * loud, 'highpass');
  }

  /** Boost lit: a cough, then a rising roar. */
  boost() {
    this.burst(420, 0.5, 0.5);
    this.burst(1800, 0.9, 0.2, 'bandpass');
    this.tone(90, 0, 0.7, 0.16, 'sawtooth', 3.2);
  }

  /** Each trick in a combo rings a step higher. */
  trick(count) {
    const f = 523 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(count - 1, 8)] / 12);
    this.tone(f, 0, 0.3, 0.13, 'triangle');
    this.tone(f * 1.5, 0.07, 0.35, 0.09);
  }

  leap() {
    this.tone(240, 0, 0.5, 0.09, 'triangle', 2.4);
    this.burst(900, 0.5, 0.1, 'bandpass');
  }

  /** The Gull Gang laughing. */
  cackle() {
    for (let i = 0; i < 6; i++) this.tone(880 - i * 55 + Math.random() * 60, i * 0.115, 0.13, 0.06, 'sawtooth', 0.62);
  }

  /** One startled gull. */
  squawk() {
    this.tone(720, 0, 0.12, 0.09, 'sawtooth', 1.9);
    this.tone(1300, 0.11, 0.25, 0.09, 'sawtooth', 0.45);
  }

  /** Metal on tin, with a squawk. */
  clonk() {
    this.tone(310, 0, 0.18, 0.2, 'square', 0.5);
    this.burst(1400, 0.15, 0.35, 'bandpass');
    this.tone(1250, 0.05, 0.22, 0.08, 'sawtooth', 0.45);
  }

  bleat() {
    for (let i = 0; i < 3; i++) this.tone(430 + i * 60, i * 0.32, 0.26, 0.05, 'sawtooth', 0.86);
  }

  dolphin() {
    for (let i = 0; i < 5; i++) this.tone(1500 + Math.random() * 900, i * 0.17, 0.14, 0.03, 'sine', i % 2 ? 1.7 : 0.6);
  }

  /** The lamp catches: a rising breath, a deep bell, and the horns of every boat in earshot. */
  lampCatches(last) {
    if (!this.context) return;
    this.tone(65, 0, 1.3, 0.2, 'sine', 2.4);
    this.burst(500, 1.2, 0.16, 'bandpass');
    for (const [f, delay, level] of [[98, 1.2, 0.26], [196, 1.2, 0.18], [392, 1.22, 0.1]]) this.tone(f, delay, 3.4, level);
    for (const [f, delay] of [[147, 3.3], [185, 4.4], [123, 5.2]]) {
      this.tone(f, delay, 1.1, 0.06, 'sawtooth');
      this.tone(f * 1.5, delay, 1.1, 0.03, 'triangle');
    }
    this.music.swell(last ? 24 : 16);
  }

  /** Cheering, built from many short bright breaths. */
  cheer() {
    for (let i = 0; i < 9; i++) this.tone(420 + Math.random() * 420, Math.random() * 0.7, 0.3, 0.014, 'triangle', 1.3);
  }

  thud(force) {
    this.burst(170, 0.3, clamp(force * 0.09, 0.1, 0.9));
  }

  thunder(closeness) {
    setTimeout(() => this.burst(110, 2.6, 0.25 + closeness * 0.6), 500 + (1 - closeness) * 1800);
  }

  update(dt, game) {
    const c = this.context;
    if (!c) return;
    const t = c.currentTime;
    const to = (param, value, k = 0.12) => param.setTargetAtTime(value, t, k);
    const { mode, body, weather, day } = game;
    const speed = Math.abs(body.speed);
    const shore = clamp(1 - Math.abs(game.field.sample(body.position.x, body.position.z)) / 9);
    // A giant wave is heard long before it is seen.
    const wave = game.storm.active ? clamp(1.15 - game.storm.gap / 90) : 0;
    to(this.surf.gain.gain, wave * 0.75 + (0.05 + shore * 0.13) * (0.75 + 0.25 * Math.sin(t * 0.7)), 0.4);
    const rush = mode === 'van' && game.van.boosting ? 1 : 0;
    this.pulse(dt, game.gang.chasing || game.storm.phase === 'run');
    to(this.wind.gain.gain, rush * 0.22 + weather.now.wind * 0.05 + clamp(body.position.y / 200) * 0.1 + (game.player.state === 'glide' ? 0.2 : 0) + speed * 0.0022, 0.3);
    to(this.wind.filter.frequency, 280 + speed * 14 + rush * 500 + Math.sin(t * 0.4) * 80, 0.3);
    to(this.rain.gain.gain, weather.now.rain * 0.11, 0.6);
    const riding = mode !== 'foot';
    const throttle = riding ? Math.abs(game.ride.throttle) : 0;
    const gear = mode === 'van' ? (speed % 8.5) / 8.5 : speed / 22;
    const pitch = mode === 'van' ? 44 + gear * 40 + Math.floor(speed / 8.5) * 9 + throttle * 8 + rush * 26 : 60 + gear * 50 + throttle * 14;
    for (const v of this.engine.voices) to(v.o.frequency, pitch * v.ratio, 0.05);
    to(this.engine.filter.frequency, 260 + throttle * 420 + speed * 16, 0.08);
    to(this.engine.gain.gain, riding ? 0.045 + throttle * 0.05 + rush * 0.05 : 0, 0.15);
    const skid = mode === 'van' ? clamp((game.van.slip - 2.4) / 6) : 0;
    to(this.road.gain.gain, mode === 'van' && game.van.grounded ? speed * (game.van.onRoad ? 0.004 : 0.011) + skid * 0.2 : mode === 'boat' ? speed * 0.012 : 0, 0.1);
    to(this.road.filter.frequency, mode === 'boat' ? 900 : lerp(240, 1500, skid), 0.1);
    this.creatures(dt, shore, day.night, game);
    this.music.update(day.night, weather.now.gloom, riding);
  }

  /** A light drum under a chase. */
  pulse(dt, on) {
    this.beat = on ? (this.beat ?? 0) - dt : 0;
    if (!on || this.beat > 0) return;
    this.beat = 0.21;
    this.beats = ((this.beats ?? 0) + 1) % 8;
    const b = this.beats;
    if (b % 4 === 0 || b === 3) this.tone(82, 0, 0.16, 0.2, 'sine', 0.55);
    if (b % 2) this.burst(5200, 0.04, 0.05, 'highpass');
    if (b % 2 === 0) this.tone([196, 196, 233, 262][b / 2], 0, 0.14, 0.035, 'square');
  }

  creatures(dt, shore, night, game) {
    this.gullTimer -= dt;
    if (this.gullTimer < 0) {
      this.gullTimer = 4 + Math.random() * 9;
      if (shore > 0.2 && night < 0.5) for (let i = 0; i < 3; i++) this.tone(1250 + Math.random() * 250, i * 0.24, 0.2, 0.02, 'sawtooth', 0.72);
    }
    this.frogTimer -= dt;
    if (this.frogTimer < 0) {
      this.frogTimer = 0.5 + Math.random() * 1.8;
      const { x, z, y } = game.body.position;
      const lush = y < 45 && (Math.hypot(x + 350, z + 430) < 280 || Math.hypot(x - 540, z + 215) < 260);
      if (lush || night > 0.6) this.tone(lush ? 2400 + Math.random() * 900 : 4100, 0, 0.07, 0.016, 'triangle', 1.25);
      if (lush && Math.random() < 0.5) this.tone(190 + Math.random() * 60, 0.05, 0.14, 0.035, 'square', 0.8);
    }
  }
}
