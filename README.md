# Elf Candy Contest

A clay-bench candy bout. Sculpt an original elf, wait at a four-stool table, then click, tap, or press space to eat faster than the rivals. The stomach fills with every bite and digests when you pause. Overfill it and you burp: that bite scores nothing and you freeze for a moment. Highest score takes the bench.

The site stays static. One human can still play the whole match against rivals built from the same sculpting parts. Two or more can share a room slip; Supabase Realtime carries presence and the bout, and there is still no database in this repo.

## Play it

GitHub Pages (project site, from `main`):

https://erdtheturd.github.io/elf-candy-contest/

## Run it locally

The page is an ES module, so open it through a local server rather than `file://`.

```bash
python3 -m http.server 4173
```

Then visit http://localhost:4173

```bash
npm test
```

runs the rules tests in `tests/sim.test.js` and the room-slip tests in `tests/rooms.test.js` and `tests/online.test.js`. There is no build step.

## How a bout works

1. Make an elf, or sit back down with the one saved in this browser. Then choose a room slip or **Just this bench**.
2. The lobby holds for one minute. Empty stools stay empty until that minute ends, then rivals sit down and the bout starts. A match always starts. Online, the elves who have a stool are already sitting during that minute. There are four stools.
3. **Skip the wait** (or press `S`) starts the seating early. During seating, the same control becomes **Start the bout**.
4. The bout is 30 seconds. Bite what is on your plate. Pass (`P`, the Pass button, or a right-click) if it will not fit. Passing takes a moment and scores nothing.
5. Fullness digests only while you are not burping. The bite that crosses full scores nothing.
6. Results show the podium. Same elf can sit another bout, or you can resculpt.

Candies, from light to dangerous: sugar pearl, peppermint, gumdrop, cocoa truffle, star toffee. Points and fill live in `js/catalog.js`.

`?dev=1` adds an **End bout** control. `?dev=1&round=8` shortens that bout (3–90 seconds) without changing the lobby minute.

## Palette

Five pigments. Skin, hair, cloth, candy, and the paper scraps are mixes of these, pressed lighter or darker. Nothing outside the set. The hexes live in `js/palette.js` and `css/workshop.css`.

| Pigment | Hex | Where it sits |
| --- | --- | --- |
| Cocoa | `#3C241C` | shadows, chalkboard, soot, the night hole |
| Clay | `#C46B45` | terracotta bodies, the table, the cove |
| Cream | `#F4E2C4` | paper tags, sugar, dough, the moon |
| Holly | `#9E342C` | berries, the Bite lump, peppermint |
| Pine | `#245443` | the felt backdrop, Pass, a calm stomach |

Characters step on twos, about 12 frames a second. Each frame the clay silhouette boils a fraction of a pixel, the way a puppet does between exposures. Bites squash the head. `prefers-reduced-motion` holds the puppet still.

## Fonts

Bundled Latin subsets, SIL Open Font License 1.1. License texts are in `assets/fonts/`.

- **Modak** by Ek Type — titles, the bout clock, scores, the Bite button.
- **Nunito** by The Nunito Project Authors (Vernon Adams, Cyreal, Jacques Le Bailly) — everything you read up close.

## Play with someone

After you sculpt an elf, **Pull up a stool** offers four ways to sit:

- **Open a room** writes a four-mark slip (`ABCD`). Pass that code. The channel is `elf-candy-contest:<code>` and nothing else.
- **Join** types a slip. Marks are the bench alphabet: letters and numbers, no `0`, `1`, `I`, or `O`.
- **Quick play** sits the slip for the current three-minute window, so two elves who press it in that window share a bench.
- **Just this bench** is the solo bout. The same thing happens on its own if the wire will not light.

The wire is Supabase Realtime on project `erd-games-multiplayer`. The page loads `@supabase/supabase-js@2.120.0` from jsDelivr. The only key in the client is the publishable key. There is no database table: presence says who is in the room, and broadcast carries the rest.

Presence tracks each elf (`clientId`, name, look, join time, ready). The host is the earliest join, with the smaller client id breaking a tie. If that stool leaves, the next earliest join takes the minute, the rivals, and the clock.

Broadcast, a few times a second at most, carries:

- `player` — the sculpt, so the other stools draw your elf
- `intent` — your bites and passes, batched
- `state` — the host's bout: phase, seed, roster, ready, match start and end, and each stool's bites, score, and stomach
- `skip`, `again`, `need`, `catchup` — start early, sit another bout, and a missed log

The host is the only one running rival brains. Everyone else folds the host's input log through `project()` in `js/sim.js`. A score on the wire is that same fold, not a number a peer invented. Your own bite shows at once; the other stools catch it on the next state, at most about four times a second.

The lobby still holds for one minute. Empty stools become rivals when it ends. **Skip the wait** (or `S`) starts seating for the whole room. A fifth elf watches until a stool is free. **End bout** (`?dev=1`) ends the match only on the host's own screen.

## Where the session sits

The screen talks only to a table session:

- `tick(now)` returns lobby, seating, intro, match, or results
- `eat()`, `pass()`, `skipLobby()`, `endEarly()`
- `again()` on an online table, to keep the same slip

`createLocalTable` in `js/session.js` is the solo bout: your elf in seat 0, rivals when the minute ends. `createOnlineTable` in `js/online.js` returns those same view objects. Room slips and channel names live in `js/rooms.js`. `js/wire.js` is the only file that knows the Supabase URL.

Asset paths are relative (`css/workshop.css`, `js/main.js`, `assets/fonts/…`), so the same files work at `/` on a local server and at `/elf-candy-contest/` on GitHub Pages.

## Layout

- `index.html` — the page
- `css/workshop.css` — the workshop UI
- `js/catalog.js` — sculpting parts, candies, rival names
- `js/sim.js` — bout rules
- `js/ai.js` — rival brains
- `js/session.js` — solo lobby and match
- `js/rooms.js` — room slips, channel names, host election, rival fill
- `js/online.js` — the online table
- `js/wire.js` — Supabase Realtime, publishable key only
- `js/draw-elf.js`, `js/draw-scene.js`, `js/draw-clay.js` — procedural clay, no downloaded art
- `js/screens.js`, `js/main.js` — screens, input, saving your elf in `localStorage`
- `js/audio.js` — short synthesized kitchen sounds
