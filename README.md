# Elf Candy Contest

A clay-bench candy bout. Sculpt an original elf, wait at a four-stool table, then click, tap, or press space to eat faster than the rivals. The stomach fills with every bite and digests when you pause. Overfill it and you burp: that bite scores nothing and you freeze for a moment. Highest score takes the bench.

The first version is a static site. One human plays the whole match; empty stools are filled by rivals built from the same sculpting parts. Real online play is a seam in the code, not a server in this repo.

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

runs the rules tests in `tests/sim.test.js`. There is no build step.

## How a bout works

1. Make an elf, or sit back down with the one saved in this browser.
2. The lobby holds for one minute. Empty stools stay empty until that minute ends, then rivals sit down and the bout starts. A match always starts.
3. **Skip the wait** (or press `S`) starts the seating early. During seating, the same control becomes **Start the bout**.
4. The bout is 30 seconds. Bite what is on your plate. Pass (`P`, the Pass button, or a right-click) if it will not fit. Passing takes a moment and scores nothing.
5. Fullness digests only while you are not burping. The bite that crosses full scores nothing.
6. Results show the podium. Same elf can sit another bout, or you can resculpt.

Candies, from light to dangerous: sugar pearl, peppermint, gumdrop, cocoa truffle, star toffee. Points and fill live in `js/catalog.js`.

`?dev=1` adds an **End bout** control. `?dev=1&round=8` shortens that bout (3–90 seconds) without changing the lobby minute.

## Palette — Kiln & Holly

Flat clay colors. No glow, no glass, no extra hues in the UI. Wall planks are the wood family only. Skin and hair are a closed set of doughs in `js/palette.js`.

| Token | Hex | Role |
| --- | --- | --- |
| ink | `#2A1814` | text, outlines |
| cocoa | `#4A2C22` | panels, depth |
| wood | `#7A4632` | table, warm boards |
| wood light | `#9A6244` | board highlight |
| clay | `#C47A52` | wall warmth |
| cream | `#F3E2C8` | plaques, type on dark |
| paper | `#F7F1E4` | highlights, eye clay |
| holly | `#C6453C` | titles, Bite, peppermint |
| holly deep | `#8C2E28` | button thickness |
| pine | `#1E5C40` | Pass, calm stomach |
| pine deep | `#143C2C` | pine thickness |
| beet | `#7A3E62` | gumdrop, third place |
| beet deep | `#5C2C48` | beet shade |
| gold | `#E2A33A` | scores, first place, focus |
| gold deep | `#B67B20` | gold thickness |
| night | `#243456` | window |
| blush | `#E7A394` | cheeks |
| mint | `#7EBEA4` | mint-clay skin |
| sugar | `#FFF8EE` | pearl, tooth |
| straw | `#E2C56A` | labels on cocoa, straw hair |
| floor | `#3E261E` | ground |

Characters step at about 12 frames a second: bob, chew, and burp holds, with a little squash. `prefers-reduced-motion` drops the idle bob.

## Fonts

Bundled Latin subsets, SIL Open Font License 1.1. License texts are in `assets/fonts/`.

- **Modak** by Ek Type — titles, the bout clock, scores, the Bite button.
- **Nunito** by The Nunito Project Authors (Vernon Adams, Cyreal, Jacques Le Bailly) — everything you read up close.

## Where multiplayer plugs in

The screen talks only to a table session (`js/session.js`):

- `tick(now)` returns lobby, seating, intro, match, or results
- `eat()`, `pass()`, `skipLobby()`, `endEarly()`

`createLocalTable` is the session this build uses. It keeps your elf in seat 0 and, when the minute ends, fills the other stools with rivals. Rival brains (`js/ai.js`) only choose eat, pass, or wait. Those choices become the same input records a remote human would send.

Scores are not messages. `project()` in `js/sim.js` is pure: a seed plus a log of `{ seat, t, action }` always produces the same totals. `t` is milliseconds on the host clock. Digest, cooldowns, and burps all live in that function.

A relay session should return those same view objects and append those same records. Suggested messages:

- `{ type: 'join', clientId, name, look }`
- `{ type: 'lobby', seed, roster, startsAt }`
- `{ type: 'start', startedAt }`
- `{ type: 'input', seat, t, action }`

The host is the only process that should run the rival brains, and it should broadcast those inputs like any other seat. Clients render `project()`. They do not trust a peer's claimed score.

GitHub Pages cannot host that relay. A free PeerJS broker, a PartyKit room, or a small Cloudflare Durable Object can carry the messages. The static client stays as it is; swap `createLocalTable` for a session that speaks the messages above.

Asset paths are relative (`css/workshop.css`, `js/main.js`, `assets/fonts/…`), so the same files work at `/` on a local server and at `/elf-candy-contest/` on GitHub Pages.

## Layout

- `index.html` — the page
- `css/workshop.css` — the workshop UI
- `js/catalog.js` — sculpting parts, candies, rival names
- `js/sim.js` — bout rules
- `js/ai.js` — rival brains
- `js/session.js` — lobby and match, the multiplayer seam
- `js/draw-elf.js`, `js/draw-scene.js`, `js/draw-clay.js` — procedural clay, no downloaded art
- `js/screens.js`, `js/main.js` — screens, input, saving your elf in `localStorage`
- `js/audio.js` — short synthesized kitchen sounds
