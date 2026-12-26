// Turns the current task into the one thing to do next, in plain words with its key. [E] marks a key to draw.
import { openToRelight, bagSize, unlitLights } from './journey.js';

/** What the next place is called when the card points at it. */
const placeName = (leg) => leg.name ?? 'the blue light';

function onFoot(game, task, leg, away) {
  const name = placeName(leg);
  if (game.player.state === 'glide') return ['glide', 'Gliding! Hold [Space], steer with [A] and [D], dive with [Shift]'];
  if (game.player.swimming && leg.callVan) return ['swim', 'Swim to the nearest beach. Hold [Shift] to swim faster'];
  if (leg.kind === 'van') return away < 4 ? ['van-door', 'Press [E] to get into the van'] : ['to-van', 'Walk to the van and press [E] to get in'];
  if (leg.kind === 'boat') return away < 5.2 ? ['boat-side', 'Press [E] to board the mail boat'] : ['to-boat', 'Walk along the pier to the mail boat and press [E]'];
  if (leg.callVan) return ['call-van', 'It is far on foot. Press [V] to call the van'];
  if (leg.kind === 'dock') return away < 7 ? ['ring-boat', 'Press [E] to take the mail boat'] : ['to-dock', `Walk to ${name} and press [E] to take the mail boat`];
  if (leg.kind === 'door') {
    if (task.climb && away > 30) return ['climb', `Climb the Cloud Stair on foot. Follow the blue line up to ${name}`];
    return away < 5 ? ['at-door', `Press [E] to relight ${name}`] : ['to-door', `Walk to the foot of ${name} and press [E]`];
  }
  if (leg.kind === 'person') {
    const act = task.kind === 'deliver' ? `hand the parcel to ${name}` : `talk to ${name}`;
    return away < 4.6 ? ['at-person', `Press [E] to ${act}`] : ['to-person', `Walk to the blue light and press [E] to ${act}`];
  }
  if (leg.kind === 'start' && task.kind === 'side') return away < 7 ? ['run-start', 'Press [E] at the sluice gate'] : ['to-point', 'Walk to the light by the sluice gate'];
  return ['to-point', 'Walk along the blue line to your marker'];
}

const BACK_UP = ['back-up', 'Hold [S] to back up, then follow the blue line'];

const nose = { since: 0, until: 0 };

/** Held up by a wall for a moment: say so, and keep saying it until the van has had time to back away. */
function noseBlocked(game) {
  const now = game.time;
  if (nose.since > now || nose.until > now + 9) nose.since = nose.until = 0;
  if (!wallAhead(game)) {
    nose.since = 0;
    return nose.until > now && game.van.speed < 1.5;
  }
  nose.since ||= now;
  if (now - nose.since > 1) nose.until = now + 2.2;
  return nose.until > now;
}

function wallAhead({ van, collision }) {
  if (van.speed > 1.5 || van.speed < -7) return false;
  const reach = van.speed < -0.5 ? 5 : 3;
  const { x, y, z } = van.position;
  return !!collision.resolve({ x: x + Math.sin(van.yaw) * reach, y: y + 0.3, z: z + Math.cos(van.yaw) * reach }, 0.9);
}

function inVan(game, task, leg, away) {
  const moving = Math.abs(game.van.speed) > 6;
  const name = placeName(leg);
  if (leg.kind === 'person') {
    const act = task.kind === 'deliver' ? `deliver to ${name}` : `talk to ${name}`;
    if (away < 20) return ['stop-person', moving ? `Hold [S] to stop, then press [E] to ${act}` : `Press [E] to ${act}`];
    if (noseBlocked(game)) return BACK_UP;
    // Each piece of advice stays until it is clearly out of date, so the card never flickers.
    const { id } = game.step;
    if (away < (id === 'roll-up' ? 42 : 32)) return ['roll-up', `Roll up slowly to the blue light by ${name}`];
    if (away < (id === 'slow-person' ? 70 : 60) && (id === 'slow-person' || Math.abs(game.van.speed) > 11)) return ['slow-person', `Slow down with [S] and stop at the blue light by ${name}`];
    return ['drive', `Hold [W] and follow the ${game.routes.colorName} line to ${name}`];
  }
  if (away < 34) {
    if (leg.dock) return ['take-boat', `${moving ? 'Stop with [S], then press' : 'Press'} [E] to take the mail boat`];
    const then = { dock: 'walk out along the pier', saddle: 'climb the Cloud Stair on foot', door: `walk to ${name}`, point: 'look around' }[leg.kind];
    if (leg.kind === 'start' && task.kind === 'finale') return away < 15 ? ['run-start', moving ? 'Stop here with [S], then press [E]' : 'Press [E] to carry the last flame'] : ['drive', 'Drive to Old Tallow Light. The last flame is waiting'];
    if (task.kind === 'side') return away < 17 ? ['run-start', moving ? 'Stop in the light with [S], then press [E]' : 'Press [E] at the sluice gate'] : ['drive', 'Roll up to the light by the sluice gate'];
    if (leg.kind === 'start') return away < 18 ? ['run-start', moving ? 'Stop near the arch with [S], then press [E]' : 'Press [E] to start the Lamp Run'] : ['drive', `Roll up to the lantern arch of ${name}`];
    return ['step-out', `${moving ? 'Stop with [S], press' : 'Press'} [E] to get out, then ${then}`];
  }
  if (noseBlocked(game)) return BACK_UP;
  if (leg.kind === 'saddle') return ['drive', 'Follow the blue line up to Kite Saddle and park there'];
  return ['drive', `Hold [W] and follow the ${game.routes.colorName} line to ${name}`];
}

function inBoat(game, task, leg, away) {
  if (away < 24 && game.travel.mooring) return ['ashore', Math.abs(game.boat.speed) > 9 ? 'Slow down with [S], then press [E] for the van' : 'Press [E] to moor and take the van'];
  if (task.offshore) return away < 46 ? ['run-start', Math.abs(game.boat.speed) > 6 ? 'Slow down with [S], then press [E]' : 'Press [E] to ride the spout'] : ['sail', 'Hold [W] and sail right up to the waterspout'];
  if (away < 14) return ['ashore', Math.abs(game.boat.speed) > 6 ? 'Slow down with [S], then press [E] to step ashore' : 'Press [E] to step ashore'];
  if (away < 70) return ['slow-boat', `Slow down with [S] and come alongside ${placeName(leg)}`];
  return ['sail', `Hold [W] and follow the blue line across the water to ${placeName(leg)}`];
}

/** Nothing on the list: say why, and what is still worth doing. */
function idle(journey) {
  if (journey.finished) return ['free', 'All seven lights burn. Wander where you like, or press [M] for the chart'];
  const next = unlitLights(journey).find((l) => openToRelight(journey, l));
  return ['free', next ? `Press [M] and choose where to go next. ${next.name} is still dark` : 'Press [M] and choose where to go next'];
}

/** { id, text }: id stays the same while the player is busy with the same action. */
export function nextStep(game) {
  const { journey, navigation, mode, ui } = game;
  const { task, goal } = navigation;
  if (ui.dialog.isOpen) {
    const { choices } = ui.dialog;
    if (choices[0]?.star) return { id: 'dialog', text: 'Press [1] to take the easy first parcel' };
    return { id: 'dialog', text: choices.length > 1 ? 'Press a number key, or click a line, to choose' : 'Press [E] to go on' };
  }
  // The line has the colour of the road that was chosen.
  const say = ([id, text]) => ({ id, text: text.replace('blue line', `${game.routes.colorName} line`) });
  if (!task || !goal) return say(idle(journey));
  const full = journey.bag.length >= bagSize(journey);
  if (full && task.kind === 'pickup') return say(['full', `Your bag is full, ${journey.bag.length} of ${bagSize(journey)}. Press [Tab] to pick a parcel to deliver first`]);
  const p = game.body.position;
  const away = Math.hypot(goal.x - p.x, goal.z - p.z);
  const { person } = game.interactions?.near ?? {};
  const step = (mode === 'foot' ? onFoot : mode === 'van' ? inVan : inBoat)(game, task, goal, away);
  return say(mode === 'foot' && person && step[0] === 'van-door' ? ['chat', `Press [E] to talk to ${person}, or walk to the van`] : step);
}

/** One longer piece of help for each kind of step, for a player who has got stuck on it. */
const HELP = {
  'gang': 'Hold [Shift] to boost along the line on the road. Bump the scooter with the van, or press [H] when it is close. Each time they lose courage, a dot under the clock goes out.',
  'gang-near': 'Keep the van on the road. When the scooters are beside you, press [H]: gulls hate a good horn.',
  'boost': 'Hold the [Shift] key on the left of the keyboard while you hold [W]. The bar at the lower right shows how much is left.',
  'jump': 'Orange and white ramps stand in the middle of the main roads. Drive straight over one with some speed.',
  'dialog': 'Each line has a number in front. Press that number on the keyboard, or click the line. [Esc] closes the talk.',
  'to-van': 'Look for the blue arrow over the van. Move the mouse until the blue arrow points up, then hold [W]. If you cannot reach it, walk to a road and press [V].',
  'van-door': 'Stand close to the side of the van and press [E] once.',
  'swim': 'Look around for land with the mouse, then hold [W]. The small map at the lower left shows the shore.',
  'call-van': 'Press [V] and the van is brought to the nearest road. Then walk to it and press [E].',
  'to-person': 'Turn with the mouse until the blue light is in front of you, then hold [W]. Hold [Shift] to run. [Space] jumps over low things.',
  'at-person': 'Stand in front of the person and press [E].',
  'to-door': 'The door is at the foot of the striped tower, under a small coloured porch. Stand in front of it and press [E].',
  'at-door': 'Press [E] at the door. If it asks for oil, deliver a parcel first: every parcel earns one can.',
  'climb': 'Leave the van at Kite Saddle. The footpath is narrow and pale, and it winds up the back of the peak. Hold [Shift] to run.',
  'to-dock': 'The pier is the long wooden deck over the water. Walk onto it and keep going until the letter E shows on screen.',
  'ring-boat': 'Stand on the pier and press [E]. The boat comes to its side.',
  'to-boat': 'The boat has a small red roof. Walk along the pier beside it and press [E].',
  'boat-side': 'Stand on the pier next to the boat and press [E].',
  'drive': 'Hold [W] to go, [A] and [D] to steer. If you are stuck, hold [S] to back up. Still stuck? Press [E] to get out, walk to the road and press [V].',
  'back-up': 'Something is in front of the van. Hold [S], steer with [A] or [D] until the road is clear, then hold [W].',
  'roll-up': 'Tap [W] to creep forward until you are beside the blue light. Hold [S] to stop, then press [E].',
  'slow-person': 'Hold [S] to brake and stop beside the blue light. You can press [E] from the driving seat.',
  'stop-person': 'Come to a full stop within a few metres of the person, then press [E].',
  'step-out': 'Hold [S] until the speed is 0, then press [E].',
  'sail': 'Hold [W] for power, [A] and [D] to steer. The blue line keeps to deep water. Hold [S] to back off a beach.',
  'slow-boat': 'Hold [S] to slow down. Stop beside the pier or on the sand, then press [E].',
  'ashore': 'You must be almost stopped, and next to the pier or in very shallow water. Then press [E].',
  'to-point': 'This is a marker you put on the chart. Press [M] and click it again to remove it, or press [Tab] for another task.',
  'full': 'You can carry only so much at once. Press [Tab] until the card says Deliver, then follow the line on the road. A longer roof rack is sold at the workshop.',
  'free': 'Press [M] for the chart. White envelopes are waiting mail, grey towers are dark lights. Click a task on the left to follow it.',
  'chart': 'Press [M]. Click any task in the list on the left and the line on the road will lead you there. Press [M] again to close.',
};

export const helpFor = (step) => HELP[step.id] ?? step.text;
