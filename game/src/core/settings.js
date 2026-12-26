// The player's settings: remembered between visits and passed on to whatever they change.
const KEY = 'monsoon-post-settings';
const DEFAULTS = { volume: 0.7, music: 0.55, mouse: 1, quality: 'medium', panels: 'all' };

export function loadSettings() {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function changeSetting(game, name, value) {
  game.settings[name] = value;
  if (name === 'volume') game.audio.setVolume(value);
  if (name === 'music') game.audio.setMusic(value);
  if (name === 'mouse') game.chase.sensitivity = value;
  if (name === 'quality') game.picture.setQuality(value);
  if (name === 'panels') game.ui.hud.root.classList.toggle('few', value === 'few');
  try {
    localStorage.setItem(KEY, JSON.stringify(game.settings));
  } catch { /* private windows simply forget settings */ }
}
