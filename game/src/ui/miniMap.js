// The round map in the corner. It turns with the camera and shows the route on the real terrain.
import { CHART, drawIcon, mapSymbols, strokeRoute, toChart } from './mapPainter.js';
import { WORLD_SIZE } from '../world/regions.js';

const SIZE = 232;

export class MiniMap {
  constructor(parent, chart) {
    this.chart = chart;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'minimap';
    this.canvas.width = this.canvas.height = SIZE * 2;
    parent.append(this.canvas);
    this.g = this.canvas.getContext('2d');
    this.span = 360;
    this.timer = 0;
  }

  update(dt, game) {
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.045;
    const { g } = this;
    const { position, yaw, speed } = game.body;
    const wide = game.mode === 'foot' ? 280 : 400 + Math.min(Math.abs(speed) * 7, 150);
    this.span += (wide - this.span) * 0.05;
    const px = (SIZE * 2) / this.span;
    const spin = game.chase.yaw + Math.PI;
    const [sin, cos] = [Math.sin(spin), Math.cos(spin)];
    const project = (x, z) => {
      const dx = (x - position.x) * px;
      const dz = (z - position.z) * px;
      return [SIZE + dx * cos - dz * sin, SIZE + dx * sin + dz * cos];
    };
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save();
    g.beginPath();
    g.arc(SIZE, SIZE, SIZE - 8, 0, 7);
    g.clip();
    g.fillStyle = '#14466f';
    g.fillRect(0, 0, SIZE * 2, SIZE * 2);
    g.save();
    g.translate(SIZE, SIZE);
    g.rotate(spin);
    const scale = (px * WORLD_SIZE) / CHART;
    g.scale(scale, scale);
    g.drawImage(this.chart, -toChart(position.x), -toChart(position.z));
    g.restore();
    game.front.draw(g, project, px, { width: SIZE * 2, height: SIZE * 2 });
    strokeRoute(g, game.navigation.route, project, 9, game.routes.color ?? undefined);
    const rim = SIZE - 30;
    for (const s of mapSymbols(game)) {
      const [x, y] = project(s.x, s.z);
      if (Math.hypot(x - SIZE, y - SIZE) < rim + 10) drawIcon(g, s.kind, x, y, s.size * 1.75, s);
    }
    const goal = game.navigation.goal;
    if (goal) {
      let [x, y] = project(goal.x, goal.z);
      const d = Math.hypot(x - SIZE, y - SIZE);
      if (d > rim) [x, y] = [SIZE + ((x - SIZE) / d) * rim, SIZE + ((y - SIZE) / d) * rim];
      drawIcon(g, 'goal', x, y, 44);
    }
    drawIcon(g, 'player', SIZE, SIZE, 42, { turn: spin - yaw + Math.PI });
    g.restore();
    this.drawRim(g, sin, cos);
  }

  drawRim(g, sin, cos) {
    g.lineWidth = 12;
    g.strokeStyle = '#fff6e4';
    g.beginPath();
    g.arc(SIZE, SIZE, SIZE - 8, 0, 7);
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = '#1d2f45';
    g.beginPath();
    g.arc(SIZE, SIZE, SIZE - 15, 0, 7);
    g.stroke();
    const [nx, ny] = [SIZE + sin * (SIZE - 28), SIZE - cos * (SIZE - 28)];
    g.fillStyle = '#d8332a';
    g.beginPath();
    g.arc(nx, ny, 20, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '700 26px "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N', nx, ny + 2);
  }
}
