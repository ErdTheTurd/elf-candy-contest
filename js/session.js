import { BRAINS, makeRoster } from './catalog.js';
import { chooseAction } from './ai.js';
import { mixSeed, mulberry32 } from './rng.js';
import { RULES, project, rankSeats } from './sim.js';

/**
 * Table session — the seam where multiplayer plugs in.
 *
 * The UI only calls tick / eat / pass / skipLobby / endEarly and reads the
 * view. createLocalTable runs every brain on this machine. A relay session
 * should return the same view shapes and append the same input records:
 *
 *   { type: 'join', clientId, name, look }
 *   { type: 'lobby', seed, roster, startsAt }
 *   { type: 'start', startedAt }
 *   { type: 'input', seat, t, action }   // t is the host clock
 *
 * Scores are never taken from a peer. Every client runs project() on the
 * shared seed plus the input log. The host is the only one that runs AI,
 * and it broadcasts those inputs like any other seat.
 *
 * createOnlineTable in online.js is that relay. It speaks Supabase
 * Realtime on elf-candy-contest:<room>. createLocalTable stays the solo
 * bout, including when the wire is down.
 */

const SEAT_EVERY = 200;
const SEAT_HOLD = 240;
const INTRO_MS = 560;

export function createLocalTable(player, rules = RULES) {
  const seed = (Math.random() * 0x7fffffff) >>> 0;
  const roster = makeRoster(seed, player);
  const config = { seed, roster, rules };
  const inputs = [];
  const aiMem = roster.map((_, index) => ({
    nextAt: 0,
    rng: mulberry32(mixSeed(seed, index + 3, 11)),
  }));

  let phase = 'lobby';
  let startsAt = null;
  let seatStamp = 0;
  let introStamp = 0;
  let matchStart = 0;
  let lastSim = 0;
  let frozenT = 0;

  function stepAi(t) {
    const cap = Math.min(t, rules.roundMs);
    while (lastSim + 50 <= cap + 0.001) {
      lastSim += 50;
      const view = project(config, inputs, lastSim);
      for (let i = 1; i < roster.length; i += 1) {
        const seat = view.seats[i];
        const action = chooseAction(roster[i].brain, seat, seat.candy, lastSim, aiMem[i], rules);
        if (!action || seat.stunned || seat.cooling) continue;
        inputs.push({ seat: i, t: lastSim, action });
      }
    }
  }

  function beginMatch(now) {
    phase = 'match';
    matchStart = now;
    lastSim = 0;
  }

  function lobbySeats(count) {
    return roster.map((seat, index) => (index < count ? toDraw(seat, null, index === 0) : null));
  }

  function simSeats(projected, withCandy) {
    return roster.map((seat, index) => toDraw(seat, projected.seats[index], index === 0, withCandy));
  }

  function tick(now) {
    if (startsAt === null) startsAt = now + rules.lobbyMs;

    if (phase === 'lobby') {
      const left = startsAt - now;
      if (left <= 0) {
        phase = 'seating';
        seatStamp = now;
      } else {
        return {
          mode: 'lobby',
          msLeft: left,
          roundMs: rules.roundMs,
          revealed: 1,
          seats: lobbySeats(1),
          youSeat: 0,
          showCandy: false,
          showScores: false,
          banner: null,
        };
      }
    }

    if (phase === 'seating') {
      const elapsed = now - seatStamp;
      const revealed = Math.min(4, 1 + Math.floor(elapsed / SEAT_EVERY));
      if (elapsed >= SEAT_EVERY * 3 + SEAT_HOLD) {
        phase = 'intro';
        introStamp = now;
      } else {
        return {
          mode: 'seating',
          msLeft: 0,
          roundMs: rules.roundMs,
          revealed,
          seats: lobbySeats(revealed),
          youSeat: 0,
          showCandy: false,
          showScores: false,
          banner: null,
        };
      }
    }

    if (phase === 'intro') {
      if (now - introStamp >= INTRO_MS) beginMatch(now);
      else {
        const preview = project(config, [], 0);
        return {
          mode: 'intro',
          msLeft: rules.roundMs,
          roundMs: rules.roundMs,
          revealed: 4,
          seats: simSeats(preview, true),
          youSeat: 0,
          showCandy: true,
          showScores: true,
          banner: 'Ready.',
        };
      }
    }

    if (phase === 'match') {
      const t = Math.min(rules.roundMs, now - matchStart);
      stepAi(t);
      if (t >= rules.roundMs) {
        frozenT = rules.roundMs;
        phase = 'results';
      } else {
        const projected = project(config, inputs, t);
        return {
          mode: 'match',
          msLeft: rules.roundMs - t,
          roundMs: rules.roundMs,
          revealed: 4,
          seats: simSeats(projected, true),
          youSeat: 0,
          showCandy: true,
          showScores: true,
          banner: null,
          projected,
        };
      }
    }

    const projected = project(config, inputs, frozenT);
    return {
      mode: 'results',
      msLeft: 0,
      roundMs: rules.roundMs,
      playedMs: frozenT,
      revealed: 4,
      seats: simSeats(projected, false),
      ranked: rankSeats(roster, projected),
      youSeat: 0,
      showCandy: false,
      showScores: false,
      banner: null,
    };
  }

  function act(action) {
    if (phase !== 'match') return null;
    const t = Math.min(rules.roundMs, performance.now() - matchStart);
    if (t < 0) return null;
    const before = project(config, inputs, t);
    const seat = before.seats[0];
    if (seat.stunned || seat.cooling) {
      return { accepted: false, stunned: seat.stunned, candy: seat.candy, fullness: seat.fullness, points: 0 };
    }
    inputs.push({ seat: 0, t, action });
    const after = project(config, inputs, t);
    const next = after.seats[0];
    return {
      accepted: true,
      stunned: next.stunned,
      burped: next.stunned && !seat.stunned,
      points: next.score - seat.score,
      candy: seat.candy,
      fullness: next.fullness,
    };
  }

  return {
    seed,
    tick,
    eat() {
      return act('eat');
    },
    pass() {
      return act('pass');
    },
    skipLobby() {
      if (phase === 'lobby') startsAt = -1;
      else if (phase === 'seating' || phase === 'intro') beginMatch(performance.now());
    },
    endEarly() {
      if (phase !== 'match') return;
      const t = Math.max(0, Math.min(rules.roundMs, performance.now() - matchStart));
      stepAi(t);
      frozenT = t;
      phase = 'results';
    },
  };
}

function toDraw(seat, sim, you, withCandy = false) {
  return {
    name: seat.name,
    look: seat.look,
    you,
    kind: seat.kind,
    brain: seat.brain,
    manner: seat.brain ? BRAINS[seat.brain] : '',
    score: sim ? sim.score : 0,
    fullness: sim ? sim.fullness : 0,
    candy: withCandy && sim ? sim.candy : null,
    stunned: sim ? sim.stunned : false,
    lastBiteAt: sim ? sim.lastBiteAt : -1,
    stuns: sim ? sim.stuns : 0,
    bites: sim ? sim.bites : 0,
  };
}

export { RULES };
