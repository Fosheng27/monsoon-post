// Monsoon Post starts here: show the title, build the isles, run the frame loop.
import { Vector3 } from '../vendor/three.module.min.js';
import { Game } from './game.js';
import { loadJourney } from './quests/journey.js';

const uiRoot = document.getElementById('ui');

function openingShot(game) {
  game.journey.hour = 16.7;
  const orbit = () => {
    if (game.playing) return;
    const a = game.time * 0.02 + 0.3;
    game.chase.hold({ eye: new Vector3(-560 + Math.sin(a) * 210, 62, 330 + Math.cos(a) * 190), look: new Vector3(-420, 46, 60), fov: 52, rate: 60 });
    requestAnimationFrame(orbit);
  };
  orbit();
}

/** Compile the night-time shaders now, so switching on the headlights never drops a frame. */
function warmUp(game) {
  for (const on of [true, false]) {
    game.van.headlight.visible = on;
    game.renderer.compile(game.scene, game.camera);
  }
}

function begin() {
  const loading = uiRoot.firstElementChild;
  const game = new Game(document.getElementById('world'), uiRoot);
  openingShot(game);
  game.ui.menus.showTitle(loadJourney(), (continuing) => (continuing ? game.start(true) : game.ui.intro.open((teach) => game.start(false, teach))));
  warmUp(game);
  let last = performance.now();
  game.renderer.setAnimationLoop((now) => {
    game.frame(Math.max(0, now - last) / 1000);
    last = now;
  });
  loading.remove();
  window.game = game;
}

uiRoot.innerHTML = '<div class="loading"><h1>Monsoon Post</h1><p>Drawing the islands</p></div>';
// Two frames so the loading page is on screen before the islands are built.
requestAnimationFrame(() => requestAnimationFrame(begin));
