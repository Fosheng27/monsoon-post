// Everything a save file remembers, and the rules that read it.
import { LIGHTHOUSES } from '../world/regions.js';
import { MONSOON_DAY } from '../world/weather.js';

const KEY = 'monsoon-post-journey-1';

export const freshJourney = () => ({
  day: 1, hour: 7.6, coins: 10, oil: 0, bag: [], delivered: [], lit: [], found: [], floats: [], owned: [],
  tracked: null, finished: null, delay: 0, metres: 0, seconds: 0, player: null, van: null, boat: null, mode: 'foot', learned: [], surprises: [], spied: [], bestDash: null, lesson: { step: 0, talked: false, over: false },
});

export const unlitLights = (j) => LIGHTHOUSES.filter((l) => !j.lit.includes(l.id));
export const openToRelight = (j, light) => !light.last || j.lit.length >= LIGHTHOUSES.length - 1;
export const bagSize = (j) => (j.owned.includes('rack') ? 4 : 2);

/** Days until landfall; every relit lamp holds the monsoon back half a day. */
export const daysLeft = (j) => MONSOON_DAY + j.delay - (j.day + j.hour / 24);
export const monsoonCloseness = (j) => (j.finished ? 0.12 : Math.max(0, 1 - Math.max(0, daysLeft(j)) / (MONSOON_DAY - 1.32)));

export function saveJourney(journey) {
  try {
    localStorage.setItem(KEY, JSON.stringify(journey));
    return true;
  } catch {
    return false;
  }
}

export function loadJourney() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved?.day) return null;
    // Saves from before the first-round lessons: whoever has already worked a round is not sent back to school.
    const seasoned = !saved.lesson && (saved.delivered?.length || saved.lit?.length || saved.bag?.length);
    const journey = { ...freshJourney(), ...saved };
    if (seasoned) journey.lesson.over = true;
    return journey;
  } catch {
    return null;
  }
}
