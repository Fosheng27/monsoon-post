// Two gifts nobody can plan for: dolphins that keep the mail boat company, and a rainbow that pays double.
import { TAU, clamp, ease, lerp } from '../core/mathTools.js';
import { createDolphin, createRainbow } from '../actors/roadsideCast.js';

export class SeaEscort {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    this.pod = [0, 1, 2, 3].map((i) => {
      const mesh = createDolphin();
      mesh.visible = false;
      game.scene.add(mesh);
      return { mesh, side: i % 2 ? 1 : -1, reach: 4.5 + i * 1.3, lag: i * 1.4 - 2, phase: i * 1.7, wet: true };
    });
    this.reset();
  }

  reset() {
    this.wait = 12;
    this.left = 0;
    this.together = 0;
  }

  update(dt) {
    const { game } = this;
    const { boat } = game;
    const cruising = game.mode === 'boat' && boat.speed > 7 && -game.field.sample(boat.position.x, boat.position.z) > 3.5;
    if (this.left <= 0) {
      if (cruising) this.wait -= dt;
      if (this.wait > 0) return void this.pod.forEach((d) => (d.mesh.visible = false));
      this.left = 26;
      this.together = 0;
      this.wait = 150;
      game.audio.dolphin();
      game.ui.hud.toast('Dolphins! Keep your speed up and they will stay', 'good');
    }
    this.left -= dt;
    if (!cruising) this.left -= dt * 3;
    else this.together += dt;
    if (this.together > 12) this.surprises.finish('dolphins', 15, 'Dolphin Escort', 'They checked your stamp and approved it.');
    const fade = clamp(Math.min(this.left / 2, (26 - this.left) / 2));
    for (const d of this.pod) {
      const t = game.time * 2.3 + d.phase;
      const arc = Math.sin(t);
      const [sin, cos] = [Math.sin(boat.yaw), Math.cos(boat.yaw)];
      const x = boat.position.x + cos * d.side * d.reach + sin * d.lag;
      const z = boat.position.z - sin * d.side * d.reach + cos * d.lag;
      d.mesh.visible = fade > 0;
      d.mesh.position.set(x, game.world.water.heightAt(x, z) + arc * 1.5 - 0.55 - (1 - fade) * 2.4, z);
      d.mesh.rotation.set(-Math.cos(t) * 0.75, boat.yaw, 0, 'YXZ');
      const wet = d.mesh.position.y < 0.05;
      if (wet !== d.wet) game.dust.splash(d.mesh.position);
      d.wet = wet;
    }
  }
}

export class SunShower {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    this.arch = createRainbow();
    game.scene.add(this.arch);
    this.reset();
  }

  reset() {
    this.wait = 210;
    this.left = 0;
    this.power = 0;
  }

  /** Deliveries under a rainbow pay half as much again. */
  get bonus() {
    return this.left > 0 ? 1.5 : 1;
  }

  update(dt) {
    const { game } = this;
    const { hour } = game.journey;
    const fair = hour > 7.5 && hour < 16.8 && game.weather.now.gloom < 0.45;
    if (this.left > 0) {
      this.left -= dt;
      if (this.left <= 0) game.ui.hud.toast('The rainbow has faded');
    } else if (!this.surprises.quiet && !game.busy && !game.moments.active && !game.gang.active && game.navigation.task?.kind === 'deliver' && fair && (this.wait -= dt) < 0) {
      this.left = 100;
      this.wait = 320 + Math.random() * 200;
      game.audio.chime('discover');
      game.ui.hud.banner('A Rainbow over the Isles', 'Lucky mail! Deliver before it fades and the pay is half as much again.');
      // It stands opposite the sun, where a real one would.
      this.bearing = Math.atan2(-game.day.sun.position.x + game.day.sun.target.position.x, -game.day.sun.position.z + game.day.sun.target.position.z);
    }
    this.power = lerp(this.power, this.left > 0 && fair ? 1 : 0, ease(0.7, dt));
    this.arch.visible = this.power > 0.01;
    if (!this.arch.visible) return;
    const eye = game.camera.position;
    const a = (this.bearing ?? 0) % TAU;
    this.arch.position.set(eye.x + Math.sin(a) * 1500, -120, eye.z + Math.cos(a) * 1500);
    this.arch.rotation.y = a + Math.PI;
    this.arch.material.uniforms.uPower.value = this.power;
  }
}
