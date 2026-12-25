// The wind took Auntie Plum's best hat. It did not take it far.
import { createCallMark, createRunawayHat } from '../actors/roadsideCast.js';
import { besideRoad } from '../places/houseKit.js';

const LOOK = { skin: '#b97a50', coat: '#b8437c', trim: '#fff1d2', legs: '#b8437c', boots: '#5a3b28', hair: '#d8d2c8', style: 'bun', outfit: 'dress', glasses: true, belt: '#ffd45e' };

export class HatHunt {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    const { roads, field, islanders, collision } = game;
    const at = besideRoad(roads, -150, 330, 7);
    this.owner = islanders.add(LOOK, at.x, at.z, at.turn, 0);
    this.spot = { x: at.x, z: at.z };
    // Somewhere open and dry, a short run away.
    this.hatAt = { x: at.x + 26, z: at.z + 16 };
    const clearWay = (p) => Array.from({ length: 30 }, (_, k) => (k + 1) / 30).every((t) => {
      const s = { x: at.x + (p.x - at.x) * t, z: at.z + (p.z - at.z) * t };
      s.y = field.sample(s.x, s.z);
      return s.y > 0.8 && !collision.resolve(s, 0.6);
    });
    for (let i = 0; i < 80; i++) {
      const a = i * 2.4;
      const p = { x: at.x + Math.cos(a) * (36 - i * 0.2), z: at.z + Math.sin(a) * (36 - i * 0.2) };
      if (field.sample(p.x, p.z) > 1.6 && field.slope(p.x, p.z) < 0.3 && roads.nearestAnywhere(p.x, p.z).distance > 9 && !collision.resolve({ ...p, y: field.sample(p.x, p.z) }, 1.4) && clearWay(p)) {
        this.hatAt = p;
        break;
      }
    }
    this.hat = createRunawayHat();
    this.mark = createCallMark();
    game.scene.add(this.hat, this.mark);
    this.stage = 'ask';
  }

  reset() {
    this.stage = this.surprises.isDone('hat') ? 'done' : 'ask';
    this.told = false;
  }

  options() {
    const p = this.game.body.position;
    const to = (s) => Math.hypot(s.x - p.x, s.z - p.z);
    if (this.stage === 'ask' || this.stage === 'found') return [[to(this.spot), this.game.mode === 'van' ? 11 : 4.2, this.stage === 'ask' ? 'Talk to Auntie Plum' : 'Give Auntie Plum her hat', () => this.talk()]];
    if (this.stage === 'look' && this.game.mode === 'foot') return [[to(this.hatAt), 3.6, 'Pick up the hat', () => this.pick()]];
    return [];
  }

  talk() {
    const { ui, player, celebration } = this.game;
    if (this.stage === 'found') {
      this.stage = 'done';
      this.owner.cheer = 3.5;
      player.waveTime = 2;
      celebration.confetti(this.spot.x, player.position.y + 2, this.spot.z, 40);
      this.surprises.finish('hat', 18, 'Hat Delivered', 'No stamp, no address, no problem.');
      return;
    }
    ui.dialog.open({
      speaker: 'Auntie Plum', role: 'Hatless', text: 'My hat! The wind had it off me and over there, by the gold sparkle. My knees have retired. Would yours mind?',
      choices: [{ label: 'I will fetch it', note: 'On foot, about 35 metres', pick: () => (this.stage = 'look') }, { label: 'Not now', pick: () => {} }],
    });
  }

  pick() {
    this.stage = 'found';
    this.game.audio.chime('take');
    this.game.ui.hud.toast('One hat, slightly sandy. Take it back to Auntie Plum', 'good');
  }

  update(dt) {
    const { game } = this;
    const { x, z } = game.body.position;
    const near = Math.hypot(this.spot.x - x, this.spot.z - z);
    this.owner.hidden = this.surprises.quiet;
    const live = !this.surprises.quiet && this.stage !== 'done' && near < 170;
    this.mark.visible = live;
    this.hat.visible = live && this.stage !== 'found' || (this.stage === 'done' && near < 90);
    if (!this.hat.visible && !live) return;
    const target = this.stage === 'look' ? this.hatAt : this.spot;
    const y = game.field.sample(target.x, target.z);
    this.mark.position.set(target.x, y + (this.stage === 'look' ? 1.5 : 2.5) + Math.sin(game.time * 3) * 0.12, target.z);
    if (this.stage === 'done') {
      this.hat.position.set(this.owner.x, y + 1.84, this.owner.z);
      this.hat.scale.setScalar(0.85);
    } else {
      this.hat.position.set(this.hatAt.x, game.field.sample(this.hatAt.x, this.hatAt.z) + 0.05 + Math.abs(Math.sin(game.time * 2.2)) * 0.12, this.hatAt.z);
      this.hat.rotation.set(0.25, Math.sin(game.time * 1.1) * 0.6, Math.sin(game.time * 2.2) * 0.2);
      this.hat.scale.setScalar(1);
      if (this.stage === 'look' && Math.random() < dt * 9) game.dust.sparkle(this.hat.position);
    }
    if (this.stage === 'ask' && near < 45 && !this.told) {
      this.told = true;
      this.owner.wave = 4;
      game.ui.hud.toast('Someone is waving by the road. Stop and press E to help', 'good');
    }
  }
}
