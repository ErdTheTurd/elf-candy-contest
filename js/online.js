import { chooseAction } from './ai.js';
import { BRAINS, sanitizeLook, sanitizeName } from './catalog.js';
import { mixSeed, mulberry32 } from './rng.js';
import {
  channelName,
  dedupeMembers,
  electHost,
  fillRoster,
  makeClientId,
  normalizeRoomCode,
} from './rooms.js';
import { RULES, candyAt, project, rankSeats } from './sim.js';

/**
 * Online table. Presence says who is on a stool. Broadcast carries characters,
 * intents, and the host's live bout (bites, score, stomach, ready, start, end).
 * One host — the earliest presence join — runs the lobby minute, the rivals,
 * and the match clock. Everyone else renders project() from that host's log.
 * Scores are not taken from a peer's claim; the throttled state is the host's
 * own project(), and a missed bite is repaired from the input tail.
 */

const SEAT_EVERY = 200;
const SEAT_HOLD = 240;
const INTRO_MS = 560;
const PACE_MS = 250;

export function createOnlineTable(player, rules = RULES, options = {}) {
  const clientId = options.clientId || makeClientId();
  const roomCode = normalizeRoomCode(options.roomCode);
  const pace = Number.isFinite(options.pace) ? options.pace : PACE_MS;
  const epoch = () => (options.now ? options.now() : Date.now());
  const joinedAt = Number.isFinite(options.joinedAt) ? options.joinedAt : Date.now();
  const name = sanitizeName(player?.name);
  const look = sanitizeLook(player?.look);

  let link = null;
  let connected = false;
  let failed = false;
  let stopped = false;
  let members = [];
  const noted = new Map();
  let hostId = null;
  let isHost = false;
  let phase = 'connecting';
  let seed = 0;
  let startsAt = 0;
  let seatStamp = 0;
  let introAt = 0;
  let matchStart = 0;
  let frozenT = 0;
  let lockedRoster = null;
  let inputs = [];
  let known = new Set();
  let fresh = [];
  let lastSim = 0;
  let aiMem = [];
  let clockOffset = 0;
  let remoteSeq = -1;
  let stateSeq = 0;
  let lastStateSend = -1e15;
  let lastIntentSend = -1e15;
  let lastCatchup = -1e15;
  let phaseEdge = false;
  let ready = false;
  const readyIds = new Set();
  let intentQueue = [];
  let localSeq = 0;
  const pending = new Map();
  let behind = false;
  let snap = null;
  let snapCount = 0;
  const biteVisual = new Map();

  function wall() {
    return epoch() + clockOffset;
  }

  function presencePayload() {
    return { clientId, name, look, joinedAt, ready };
  }

  function humans() {
    const list = dedupeMembers(members.map((member) => {
      const note = noted.get(member.clientId);
      return note ? { ...member, name: note.name, look: note.look } : member;
    }));
    if (!list.some((member) => member.clientId === clientId)) {
      list.push({ clientId, name, look, joinedAt, ready });
    }
    return list
      .sort((a, b) => a.joinedAt - b.joinedAt || (a.clientId < b.clientId ? -1 : 1))
      .slice(0, 4);
  }

  function config() {
    return { seed, roster: lockedRoster, rules };
  }

  function youIndex() {
    const source = lockedRoster || humans();
    return source.findIndex((seat) => seat && seat.clientId === clientId);
  }

  function markReady(id) {
    if (!id) return;
    readyIds.add(id);
    if (id === clientId) ready = true;
  }

  function ensureAi() {
    if (aiMem.length) return;
    aiMem = (lockedRoster || []).map((_, index) => ({
      nextAt: 0,
      rng: mulberry32(mixSeed(seed || 1, index + 3, 11)),
    }));
  }

  function ensureLobby(now) {
    if (!isHost || lockedRoster) return;
    if (!seed) seed = ((Math.random() * 0x7fffffff) >>> 0) || 1;
    if (!startsAt) startsAt = now + rules.lobbyMs;
    if (phase === 'connecting') phase = 'lobby';
  }

  function beginSeating(now) {
    if (lockedRoster) {
      phase = 'seating';
      return;
    }
    if (!seed) seed = ((Math.random() * 0x7fffffff) >>> 0) || 1;
    lockedRoster = fillRoster(seed, humans());
    phase = 'seating';
    seatStamp = now;
    phaseEdge = true;
    ensureAi();
  }

  function beginIntro(now) {
    phase = 'intro';
    introAt = now;
    phaseEdge = true;
  }

  function beginMatch(now) {
    phase = 'match';
    matchStart = now;
    lastSim = 0;
    phaseEdge = true;
    ensureAi();
  }

  function beginResults(t) {
    phase = 'results';
    frozenT = t;
    phaseEdge = true;
  }

  function openNext(now) {
    seed = ((Math.random() * 0x7fffffff) >>> 0) || 1;
    startsAt = now + rules.lobbyMs;
    seatStamp = 0;
    introAt = 0;
    matchStart = 0;
    frozenT = 0;
    lockedRoster = null;
    inputs = [];
    known = new Set();
    fresh = [];
    lastSim = 0;
    aiMem = [];
    ready = false;
    readyIds.clear();
    intentQueue = [];
    behind = false;
    snap = null;
    snapCount = 0;
    localSeq = 0;
    biteVisual.clear();
    phase = 'lobby';
    phaseEdge = true;
  }

  function hostAdvance(now) {
    if (!isHost) return;
    ensureLobby(now);
    let guard = 0;
    while (guard < 4) {
      guard += 1;
      if (phase === 'lobby' && startsAt && now >= startsAt) beginSeating(now);
      else if (phase === 'seating') {
        const empty = 4 - lockedRoster.filter((seat) => seat.kind === 'human').length;
        const need = (empty === 0 ? 0 : SEAT_EVERY * empty) + SEAT_HOLD;
        if (now - seatStamp >= need) beginIntro(now);
        else break;
      } else if (phase === 'intro') {
        if (now - introAt >= INTRO_MS) beginMatch(now);
        else break;
      } else break;
    }
    if (phase === 'match') {
      const t = Math.min(rules.roundMs, now - matchStart);
      stepAi(t);
      if (t >= rules.roundMs) beginResults(rules.roundMs);
    }
  }

  function stepAi(t) {
    if (!lockedRoster) return;
    const cap = Math.min(t, rules.roundMs);
    while (lastSim + 50 <= cap + 0.001) {
      lastSim += 50;
      const view = project(config(), inputs, lastSim);
      for (let i = 0; i < lockedRoster.length; i += 1) {
        if (lockedRoster[i].kind !== 'ai') continue;
        const seat = view.seats[i];
        const action = chooseAction(lockedRoster[i].brain, seat, seat.candy, lastSim, aiMem[i], rules);
        if (!action || seat.stunned || seat.cooling) continue;
        pushInput({ id: `ai:${i}:${lastSim}:${action}`, seat: i, t: lastSim, action });
      }
    }
  }

  function pushInput(input) {
    if (!input || known.has(input.id)) return false;
    known.add(input.id);
    inputs.push(input);
    fresh.push(input);
    return true;
  }

  function mergeInputs(list) {
    for (const raw of list || []) {
      const input = cleanInput(raw);
      if (!input) continue;
      if (known.has(input.id)) {
        const found = inputs.find((item) => item.id === input.id);
        if (found) found.t = input.t;
        continue;
      }
      known.add(input.id);
      inputs.push(input);
    }
  }

  function cleanInput(raw) {
    if (!raw || (raw.action !== 'eat' && raw.action !== 'pass')) return null;
    const seat = Number(raw.seat);
    const t = Number(raw.t);
    const id = String(raw.id || '').slice(0, 48);
    if (!id || !Number.isInteger(seat) || seat < 0 || seat > 3) return null;
    if (!Number.isFinite(t) || t < 0) return null;
    return { id, seat, t: Math.min(rules.roundMs, t), action: raw.action };
  }

  function cleanRoster(list) {
    if (!Array.isArray(list) || list.length !== 4) return null;
    return list.map((seat, index) => {
      const kind = seat?.kind === 'human' ? 'human' : 'ai';
      const brain = kind === 'ai' && BRAINS[seat?.brain] ? seat.brain : null;
      return {
        id: String(seat?.id || (kind === 'ai' ? `rival-${index}` : `seat-${index}`)).slice(0, 40),
        clientId: seat?.clientId ? String(seat.clientId).slice(0, 40) : null,
        name: sanitizeName(seat?.name),
        look: sanitizeLook(seat?.look),
        kind,
        brain: kind === 'ai' ? (brain || 'careful') : null,
      };
    });
  }

  function clock() {
    return epoch() + clockOffset;
  }

  function confirmedCount() {
    let count = 0;
    for (const input of inputs) if (!pending.has(input.id)) count += 1;
    return count;
  }

  function takeOver(now) {
    if (phase === 'match' && behind && snap && lockedRoster) {
      frozenT = Math.max(0, Math.min(rules.roundMs, now - matchStart));
      phase = 'results';
    } else if (phase === 'match') {
      lastSim = Math.max(0, now - matchStart);
    }
    ensureAi();
    phaseEdge = true;
  }

  function considerHost(now) {
    const next = electHost(members);
    const was = isHost;
    if (next !== hostId) remoteSeq = -1;
    hostId = next;
    isHost = Boolean(next) && next === clientId;
    if (isHost && !was) takeOver(now);
    if (isHost) ensureLobby(now);
  }

  function handlePresence(list) {
    members = dedupeMembers(list).map((member) => ({
      clientId: String(member.clientId),
      name: sanitizeName(member.name),
      look: sanitizeLook(member.look),
      joinedAt: Number(member.joinedAt) || 0,
      ready: Boolean(member.ready),
    }));
    considerHost(clock());
  }

  function handleEvent(message) {
    if (stopped || !message || typeof message !== 'object') return;
    if (message.type === 'player') {
      const id = String(message.clientId || '');
      if (!id || id === clientId) return;
      noted.set(id, { name: sanitizeName(message.name), look: sanitizeLook(message.look) });
      return;
    }
    if (message.type === 'intent') {
      onIntent(message);
      return;
    }
    if (message.type === 'skip') {
      if (isHost) applySkip(String(message.clientId || ''));
      return;
    }
    if (message.type === 'again') {
      if (isHost && phase === 'results') openNext(clock());
      return;
    }
    if (message.type === 'need') {
      if (!isHost || !link) return;
      const now = clock();
      if (now - lastCatchup < 1000) return;
      lastCatchup = now;
      link.send({ type: 'catchup', hostId: clientId, inputs, inputCount: inputs.length });
      return;
    }
    if (message.type === 'catchup') {
      if (!hostId || message.hostId !== hostId || isHost) return;
      if (Array.isArray(message.inputs) && message.inputs.length >= inputs.length) {
        inputs = [];
        known = new Set();
        pending.clear();
        mergeInputs(message.inputs);
        behind = confirmedCount() < Number(message.inputCount || inputs.length);
      }
      return;
    }
    if (message.type === 'state') applyState(message);
  }

  function onIntent(message) {
    if (!isHost || phase !== 'match' || !lockedRoster) return;
    const seat = lockedRoster.findIndex((item) => item.clientId === message.clientId);
    if (seat < 0) return;
    const now = clock();
    for (const item of message.actions || []) {
      if (!item || known.has(item.id)) continue;
      if (item.action !== 'eat' && item.action !== 'pass') continue;
      const at = Number(item.at);
      if (!Number.isFinite(at)) continue;
      const clamped = Math.min(now + 250, Math.max(now - 2000, at));
      const t = Math.max(0, Math.min(rules.roundMs, clamped - matchStart));
      const before = project(config(), inputs, t);
      if (before.seats[seat].stunned || before.seats[seat].cooling) continue;
      pushInput({ id: String(item.id).slice(0, 48), seat, t, action: item.action });
    }
  }

  function applySkip(id) {
    markReady(id);
    const now = clock();
    if (phase === 'lobby') beginSeating(now);
    else if (phase === 'seating' || phase === 'intro') beginMatch(now);
  }

  function applyState(message) {
    if (isHost) return;
    if (message.hostId && hostId && message.hostId !== hostId) return;
    if (typeof message.seq === 'number' && message.seq < remoteSeq) return;
    if (typeof message.seq === 'number') remoteSeq = message.seq;
    if (Number.isFinite(Number(message.now))) clockOffset = Number(message.now) - epoch();
    const previousSeed = seed;
    if (message.seed != null && message.seed !== '') seed = (Number(message.seed) >>> 0) || 1;
    if (Number.isFinite(Number(message.startsAt))) startsAt = Number(message.startsAt);
    if (Number.isFinite(Number(message.seatStamp))) seatStamp = Number(message.seatStamp);
    if (Number.isFinite(Number(message.introAt))) introAt = Number(message.introAt);
    if (Number.isFinite(Number(message.matchStart))) matchStart = Number(message.matchStart);
    if (Number.isFinite(Number(message.frozenT))) frozenT = Number(message.frozenT);
    const nextPhase = message.phase;
    if (nextPhase === 'lobby' || nextPhase === 'seating' || nextPhase === 'intro' || nextPhase === 'match' || nextPhase === 'results') {
      phase = nextPhase;
    }
    if (previousSeed && seed !== previousSeed) {
      inputs = [];
      known = new Set();
      pending.clear();
      behind = false;
      snap = null;
      biteVisual.clear();
    }
    if (message.roster) {
      const cleaned = cleanRoster(message.roster);
      if (cleaned) lockedRoster = cleaned;
    }
    if (phase === 'lobby') lockedRoster = null;
    if (Array.isArray(message.ready)) {
      readyIds.clear();
      message.ready.forEach((id) => markReady(String(id)));
    }
    mergeInputs(message.tail);
    const echoed = new Set((message.tail || []).filter(Boolean).map((input) => input.id));
    const heard = wall();
    for (const [id, at] of pending) {
      if (echoed.has(id)) pending.delete(id);
      else if (heard - at > 700) {
        pending.delete(id);
        known.delete(id);
        inputs = inputs.filter((input) => input.id !== id);
      }
    }
    if (phase === 'results') {
      for (const id of [...pending.keys()]) {
        known.delete(id);
        inputs = inputs.filter((input) => input.id !== id);
      }
      pending.clear();
    }
    snapCount = Number(message.inputCount) || confirmedCount();
    behind = confirmedCount() < snapCount;
    snap = Array.isArray(message.seats) ? message.seats : null;
    if (behind && link && epoch() - lastCatchup >= 1000) {
      lastCatchup = epoch();
      link.send({ type: 'need', clientId, have: inputs.length });
    }
  }

  function buildState(now) {
    stateSeq += 1;
    let projected = null;
    if (lockedRoster && (phase === 'match' || phase === 'intro' || phase === 'results')) {
      const t = phase === 'results' ? frozenT : phase === 'match' ? Math.min(rules.roundMs, now - matchStart) : 0;
      projected = project(config(), inputs, t);
    }
    const tail = fresh.slice();
    const seen = new Set(tail.map((input) => input.id));
    for (const input of inputs.slice(-8)) {
      if (!seen.has(input.id)) tail.push(input);
    }
    return {
      type: 'state',
      seq: stateSeq,
      hostId: clientId,
      phase,
      seed,
      startsAt,
      seatStamp,
      introAt,
      matchStart,
      frozenT,
      now,
      roster: lockedRoster,
      inputCount: inputs.length,
      tail,
      ready: [...readyIds],
      seats: projected
        ? projected.seats.map((seat) => ({
          score: seat.score,
          fullness: seat.fullness,
          bites: seat.bites,
          stuns: seat.stuns,
          passes: seat.passes,
          candyIndex: seat.candyIndex,
          stunUntil: seat.stunUntil,
          cooldownUntil: seat.cooldownUntil,
        }))
        : null,
    };
  }

  function flush(now) {
    if (!link || !connected || stopped) return;
    if (!isHost && intentQueue.length && now - lastIntentSend >= pace) {
      const actions = intentQueue.slice(0, 8);
      if (link.send({ type: 'intent', clientId, actions }) !== false) {
        intentQueue.splice(0, actions.length);
        lastIntentSend = now;
      }
    }
    if (isHost && (phaseEdge || now - lastStateSend >= pace)) {
      const message = buildState(now);
      if (link.send(message) !== false) {
        phaseEdge = false;
        lastStateSend = now;
        const sent = new Set(fresh.map((input) => input.id));
        fresh = fresh.filter((input) => !sent.has(input.id));
      }
    }
  }

  function revealCount(now) {
    const present = humans().length;
    if (!lockedRoster || phase === 'lobby' || phase === 'connecting') return Math.min(4, Math.max(present, youIndex() >= 0 ? 1 : 0));
    const seated = lockedRoster.filter((seat) => seat.kind === 'human').length;
    if (phase === 'seating') {
      return Math.min(4, seated + Math.floor(Math.max(0, now - seatStamp) / SEAT_EVERY));
    }
    return 4;
  }

  function visualBite(index, simT) {
    if (!(simT >= 0)) return -1;
    const prev = biteVisual.get(index);
    if (!prev || prev.simT !== simT) biteVisual.set(index, { simT, at: performance.now() });
    return biteVisual.get(index).at;
  }

  function paintSeat(seat, sim, index, withCandy) {
    let shown = sim;
    if (behind && snap && snap[index]) {
      const overlay = snap[index];
      shown = {
        ...(sim || {}),
        score: overlay.score,
        fullness: overlay.fullness,
        bites: overlay.bites,
        stuns: overlay.stuns,
        candyIndex: overlay.candyIndex,
        candy: candyAt({ seed, roster: lockedRoster || [seat], rules }, lockedRoster ? index : 0, overlay.candyIndex || 0),
        stunned: overlay.stunUntil > (phase === 'match' ? wall() - matchStart : 0),
        lastBiteAt: sim ? sim.lastBiteAt : -1,
      };
    }
    return {
      name: seat.name,
      look: seat.look,
      you: seat.clientId === clientId,
      kind: seat.kind,
      brain: seat.brain,
      manner: seat.brain ? BRAINS[seat.brain] : '',
      score: shown ? shown.score : 0,
      fullness: shown ? shown.fullness : 0,
      candy: withCandy && shown ? shown.candy : null,
      stunned: shown ? shown.stunned : false,
      lastBiteAt: shown && shown.lastBiteAt >= 0 ? visualBite(index, shown.lastBiteAt) : -1,
      stuns: shown ? shown.stuns : 0,
      bites: shown ? shown.bites : 0,
    };
  }

  function seatsFor(now, withCandy) {
    const source = lockedRoster || humans();
    const revealed = revealCount(now);
    let projected = null;
    if (lockedRoster && (phase === 'intro' || phase === 'match' || phase === 'results')) {
      const t = phase === 'results' ? frozenT : phase === 'intro' ? 0 : Math.min(rules.roundMs, Math.max(0, now - matchStart));
      projected = project(config(), inputs, t);
    }
    const seats = [null, null, null, null];
    for (let i = 0; i < 4; i += 1) {
      const seat = source[i];
      if (!seat) continue;
      if (lockedRoster && i >= revealed) continue;
      seats[i] = paintSeat(seat, projected ? projected.seats[i] : null, i, withCandy);
    }
    return seats;
  }

  function statusText() {
    if (youIndex() < 0) return 'The four stools are taken. You will sit the next bout.';
    const names = humans().map((seat) => sanitizeName(seat.name));
    if (phase === 'seating') return 'Empty stools are growing rivals.';
    if (names.length > 1) {
      return `${names.join(' and ')} at the bench. Empty stools become rivals when the minute ends.`;
    }
    return 'Share the slip. Empty stools become rivals when the minute ends.';
  }

  function render(now) {
    const clock = now;
    if (!connected) {
      return {
        mode: 'table',
        roomCode,
        roomStatus: failed ? 'The wire is down.' : 'Lighting the wire…',
        busy: !failed,
        seats: null,
      };
    }
    if (phase === 'connecting' || phase === 'lobby') {
      const left = startsAt ? Math.max(0, startsAt - clock) : rules.lobbyMs;
      return {
        mode: 'lobby',
        msLeft: left,
        roundMs: rules.roundMs,
        revealed: revealCount(clock),
        seats: seatsFor(clock, false),
        youSeat: youIndex(),
        showCandy: false,
        showScores: false,
        banner: null,
        roomCode,
        online: true,
        hosting: isHost,
        statusText: startsAt ? statusText() : 'Waiting for the host to set the minute.',
      };
    }
    if (phase === 'seating') {
      return {
        mode: 'seating',
        msLeft: 0,
        roundMs: rules.roundMs,
        revealed: revealCount(clock),
        seats: seatsFor(clock, false),
        youSeat: youIndex(),
        showCandy: false,
        showScores: false,
        banner: null,
        roomCode,
        online: true,
        hosting: isHost,
        statusText: statusText(),
      };
    }
    const watching = youIndex() < 0;
    if (phase === 'intro' || phase === 'match') {
      const t = phase === 'match' ? Math.min(rules.roundMs, Math.max(0, clock - matchStart)) : 0;
      return {
        mode: phase === 'intro' ? 'intro' : 'match',
        msLeft: phase === 'intro' ? rules.roundMs : rules.roundMs - t,
        roundMs: rules.roundMs,
        revealed: 4,
        seats: seatsFor(clock, true),
        youSeat: watching ? -1 : youIndex(),
        showCandy: true,
        showScores: true,
        banner: phase === 'intro' ? 'Ready.' : watching ? 'This bout started without your stool.' : null,
        roomCode,
        online: true,
        hosting: isHost,
        watching,
      };
    }
    const projected = lockedRoster ? project(config(), inputs, frozenT) : null;
    const ranked = projected
      ? rankSeats(lockedRoster, behind && snap
        ? {
          seats: snap.map((seat) => ({
            score: seat.score,
            stuns: seat.stuns,
            bites: seat.bites,
            passes: seat.passes || 0,
          })),
        }
        : projected)
      : [];
    return {
      mode: 'results',
      msLeft: 0,
      roundMs: rules.roundMs,
      playedMs: frozenT,
      revealed: 4,
      seats: seatsFor(clock, false),
      ranked,
      youSeat: youIndex(),
      showCandy: false,
      showScores: false,
      banner: null,
      roomCode,
      online: true,
      hosting: isHost,
      provisional: behind && !snap,
    };
  }

  function act(action) {
    if (phase !== 'match' || !lockedRoster) return null;
    const seat = youIndex();
    if (seat < 0) return null;
    const now = clock();
    const t = Math.max(0, Math.min(rules.roundMs, now - matchStart));
    const before = project(config(), inputs, t);
    const current = before.seats[seat];
    if (current.stunned || current.cooling) {
      return { accepted: false, stunned: current.stunned, candy: current.candy, fullness: current.fullness, points: 0 };
    }
    const id = `${clientId}:${localSeq += 1}`;
    pushInput({ id, seat, t, action });
    if (!isHost) {
      pending.set(id, now);
      intentQueue.push({ id, action, at: now });
    }
    const after = project(config(), inputs, t);
    const next = after.seats[seat];
    return {
      accepted: true,
      stunned: next.stunned,
      burped: next.stunned && !current.stunned,
      points: next.score - current.score,
      candy: current.candy,
      fullness: next.fullness,
    };
  }

  return {
    roomCode,
    clientId,
    async open() {
      try {
        channelName(roomCode);
      } catch {
        failed = true;
        return false;
      }
      try {
        link = await options.connect({
          roomCode,
          clientId,
          presence: presencePayload(),
          onPresence: handlePresence,
          onEvent: handleEvent,
        });
        if (stopped) {
          await link.leave();
          return false;
        }
        connected = true;
        link.send({ type: 'player', clientId, name, look, joinedAt });
        considerHost(clock());
        phaseEdge = true;
        return true;
      } catch {
        failed = true;
        connected = false;
        return false;
      }
    },
    async leave() {
      stopped = true;
      const current = link;
      link = null;
      connected = false;
      if (!current) return;
      try {
        await current.leave();
      } catch {
        /* the socket is already gone */
      }
    },
    tick(now) {
      if (stopped) return { mode: 'title', seats: null };
      const stamp = clock();
      if (connected && isHost) hostAdvance(stamp);
      flush(stamp);
      return render(stamp);
    },
    eat() {
      return act('eat');
    },
    pass() {
      return act('pass');
    },
    skipLobby() {
      if (!connected || !link) return;
      markReady(clientId);
      link.track?.(presencePayload());
      if (isHost) applySkip(clientId);
      else link.send({ type: 'skip', clientId });
    },
    endEarly() {
      if (!connected || !link || phase !== 'match') return;
      if (!isHost) return;
      const t = Math.max(0, Math.min(rules.roundMs, clock() - matchStart));
      stepAi(t);
      beginResults(t);
    },
    again() {
      if (!connected || !link || phase !== 'results') return;
      if (isHost) openNext(clock());
      else link.send({ type: 'again', clientId });
    },
  };
}
