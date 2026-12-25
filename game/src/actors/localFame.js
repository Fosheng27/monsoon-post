// People who know you: they turn, wave and shout your name as the van goes by, and more of them turn out as a place gets fonder of you.
import * as THREE from '../../vendor/three.module.min.js';
import { COURIER_NAME } from '../places/townSpirit.js';

const N = COURIER_NAME;
const SHOUTS = [[`Hello, ${N}!`, `It's ${N}!`, `Hi, ${N}!`], [`Go, ${N}, go!`, `${N}! Nice van!`, `Look, it's ${N}!`], [`${N}! ${N}! ${N}!`, `Best post ever!`, `We love you, ${N}!`]];
const FANS = [
  { outfit: 'dress', coat: '#e4573d', trim: '#ffd45e', legs: '#e4573d', skin: '#8d5a3a', hair: '#1f1a18', style: 'long', hat: 'band', hatColor: '#ffd45e' },
  { outfit: 'shirt', coat: '#ffd45e', trim: '#fff6e4', legs: '#2b5a7c', skin: '#c98a5e', hair: '#3a2620', style: 'curly', shorts: true, sleeves: 'short', size: 0.74 },
  { outfit: 'vest', coat: '#7fd6c2', trim: '#b8437c', legs: '#34404c', skin: '#6d412b', hair: '#1f1a18', style: 'short', hat: 'straw', hatColor: '#dcc07a' },
];

export class LocalFame {
  constructor(game) {
    this.game = game;
    this.fans = {};
    for (const [id, place] of Object.entries(game.world.spirit.places)) {
      this.fans[id] = place.pairs.slice(2, 5).map((pair, i) => {
        const e = pair.ends[i % 2];
        const s = i % 2 ? 1 : -1;
        const person = game.islanders.add({ boots: '#5a3b28', ...FANS[i] }, e.x - Math.cos(pair.turn) * 0.9 * s, e.z + Math.sin(pair.turn) * 0.9 * s, pair.turn + (i % 2 ? Math.PI / 2 : -Math.PI / 2), 0);
        person.hidden = true;
        return person;
      });
    }
    this.signs = [0, 1].map(() => this.createSign());
    this.timer = 0;
    this.wait = 0;
  }

  createSign() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 112;
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    sprite.visible = false;
    sprite.renderOrder = 6;
    this.game.scene.add(sprite);
    return { canvas, map, sprite, left: 0, who: null };
  }

  refresh() {
    for (const [id, fans] of Object.entries(this.fans)) fans.forEach((f, i) => (f.hidden = i >= this.game.world.spirit.places[id].level));
  }

  say(sign, person, words) {
    const g = sign.canvas.getContext('2d');
    g.clearRect(0, 0, 512, 112);
    g.font = '700 58px "Trebuchet MS", sans-serif';
    const w = Math.min(500, g.measureText(words).width + 44);
    g.fillStyle = '#fff6e4';
    g.strokeStyle = '#1d2f45';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(256 - w / 2, 5, w, 82, 26);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(238, 84);
    g.lineTo(256, 108);
    g.lineTo(276, 84);
    g.fill();
    g.fillStyle = '#1d2f45';
    g.textAlign = 'center';
    g.fillText(words, 256, 67, 470);
    sign.map.needsUpdate = true;
    Object.assign(sign, { left: 2.6, who: person });
  }

  update(dt) {
    const { game } = this;
    const p = game.body.position;
    for (const s of this.signs) {
      s.left -= dt;
      s.sprite.visible = s.left > 0 && s.who.model.root.visible;
      if (!s.sprite.visible) continue;
      const { x, y, z } = s.who.model.root.position;
      const size = Math.min(1.7, 0.75 + Math.hypot(x - p.x, z - p.z) / 26) * Math.min(1, (2.6 - s.left) * 7);
      s.sprite.scale.set(size * 2.7, size * 0.59, 1);
      s.sprite.position.set(x, y + 2.05 + size * 0.3, z);
    }
    this.timer -= dt;
    this.wait -= dt;
    if (this.timer > 0) return;
    this.timer = 0.25;
    if (this.wait > 0) return;
    const place = Object.values(game.world.spirit.places).find((q) => q.level && Math.hypot(q.spot.x - p.x, q.spot.z - p.z) < 130);
    const sign = place && this.signs.find((s) => s.left <= 0);
    if (!sign) return;
    const { x: vx, z: vz } = game.body.velocity;
    const near = game.islanders.people.filter((q) => {
      const [dx, dz] = [q.x - p.x, q.z - p.z];
      const d = Math.hypot(dx, dz);
      return !q.hidden && d > 3 && d < 34 && dx * vx + dz * vz >= 0 && !(q.shouted > game.time);
    });
    if (!near.length) return;
    const who = near[Math.floor(Math.random() * near.length)];
    who.shouted = game.time + 25;
    if (place.level > 1) who.cheer = 2.4;
    else who.wave = 2.6;
    const list = SHOUTS[place.level - 1];
    this.say(sign, who, list[Math.floor(Math.random() * list.length)]);
    this.wait = 1.1;
  }
}
