# Monsoon Post

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Fosheng27/monsoon-post/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Fosheng27/monsoon-post/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

An open world stunt-courier game for the browser. You are the last courier of the Pelita Isles. Boost, drift and jump a small van to deliver fourteen parcels, win them back from the scooter-riding Gull Gang, relight seven old lighthouses, and then outrun the monsoon itself.

![The van flies off a ramp after the Gull Gang, Old Tallow Light behind](screenshots/1-cover.jpg)

The whole island chain is one continuous world: a fishing town, rice terraces, a jungle, a mountain pass, mangroves, a long beach and a harbour, each with a landmark you can steer by.

## Play

You need Node.js 22.18 or later and a desktop browser. Double-click `play.cmd` on Windows, or run:

    node play.mjs

A new season opens with three picture cards and then you are at the wheel, first parcel aboard. The first round teaches one step at a time and takes about two minutes. The card at the top left always says what to do next, with the key; a blue marker and a blue line show where. Both the lesson and the cards can be skipped.

- **The storm front.** A wall of rain comes in from the west every afternoon and falls back at dawn, further each day. It cannot pass a lit lighthouse, so every lamp you relight shoves it back and brings out the sun. Inside: a slick road, lightning you can steer round, no gulls, and half as much again for the mail.
- **Which way?** Many parcels can go by two or three real roads, each with its time, its pay and its risks: storm, gulls, rough ground, something to see. The coloured line shows the one you chose, and its bonus is paid only if you drove it.
- **Two set pieces, out in the world.** Look for the tall columns of light: the Dead Letter Spout, a waterspout full of lost letters off Long Amber (by boat, then by kite), and the Sluice Run, a race against a flood from the Sky Wheel down to the port. Both give medals and can be played again; so can the lighthouse trials, at any lit lamp.
- **Boost.** Drifts, ramps, near misses, letters on the road and shortcuts build a combo and fill the bar at the lower right. Shift burns it. Glowing arrows on the road give a push for free. The mail boat can boost too.
- **The Gull Gang.** They ambush some deliveries, each time with another trick. Honk at the last moment to shoo them off; if they snatch the parcel, chase them and boost into the scooter. If they get away the parcel only pays half.
- **Deliveries with a surprise.** Crabs climb out of the box, rice cakes go cold, a hillside comes down, the spring tide covers a bridge.
- **Seven lamps, six challenges.** Carry a flame up the stairs in the wind, thread a kite through rings, repeat the frogs' song, set the clockwork, creep past Big Mother, race the reef. Each is short, restarts at once, and can be skipped after three tries. A lit lamp lights up its whole region and opens a race there.
- **The wave.** Once a storm wave chases you down the coast road. The last lamp has to be carried across the island with the whole monsoon behind you.
- **Always one more thing.** Every delivery earns one to three stars, changes the place it went to and counts towards your courier rank. Ranks bring paint, horns, trails, hats and gadgets (G to put them on). The stamp book (B) keeps everything you have done.

![Outrunning the monsoon](screenshots/2-wave.jpg)

There is more by the roadside: a yellow "!" means somebody wants a quick favour, a race or a loud horn. There are telescopes to look through, company at sea, and now and then a rainbow that pays extra. All of it is optional.

The game makes no network requests. It saves by itself in the browser.

| Key | Action |
| --- | --- |
| W A S D, mouse | Walk, drive, steer, look around |
| Shift | Boost in the van and the boat, run on foot |
| Space | Drift in the van, jump and glide on foot |
| E | Talk, get in or out, relight a lamp |
| M / Tab | Chart (Tab folds its list) / next task |
| G / B | Garage: paint, horn, trail, hat / stamp book |
| T | Show the hint for the current step again |
| U | Fewer panels on the screen, and back |
| V / H / C / Esc | Call the van / horn (gulls hate it) / camera behind / pause |

## Pack

    MAKEFUN_OUTPUT_DIR=out node main.ts

## Where things are

- `game/src/world`: terrain, roads, sea, sky, weather, plants
- `game/src/places`: towns, landmarks, lighthouses
- `game/src/actors`: courier, van, boat, islanders, wildlife
- `game/src/quests`: deliveries, lighthouses, guidance and first-round lessons, stunts and combos, the Gull Gang, the storm race, stars, ranks, rewards, stamps, discoveries, upgrades, saving, ending
- `game/src/instances`: the Dead Letter Spout and the Sluice Run
- `game/src/game.js` builds everything and introduces it to each other; `game/src/core/frameLoop.js` runs one frame
- `game/src/quests/trials` and `game/src/quests/surprises`: one file for each lighthouse challenge and each surprise on the road
- `game/src/ui` and `game/src/audio`: maps, HUD, menus, sound and music

The code is MIT licensed. three.js (MIT) is in `game/vendor`. All models, textures, sound and music are generated by the code.
