import assert from 'node:assert/strict';
import test from 'node:test';
import { createOnlineTable } from '../js/online.js';
import { channelName, isGameChannel } from '../js/rooms.js';
import { RULES } from '../js/sim.js';

function createHub() {
  const rooms = new Map();
  const joined = [];
  return {
    joined,
    async connect({ roomCode, clientId, presence, onPresence, onEvent }) {
      const name = channelName(roomCode);
      if (!isGameChannel(name)) throw new Error(`refusing ${name}`);
      joined.push(name);
      if (!rooms.has(name)) rooms.set(name, new Set());
      const room = rooms.get(name);
      const member = { clientId, presence: { ...presence }, onPresence, onEvent };
      room.add(member);
      const sync = () => {
        const list = [...room].map((item) => ({ ...item.presence }));
        for (const item of room) item.onPresence(list);
      };
      sync();
      return {
        send(payload) {
          for (const item of room) if (item !== member) item.onEvent(payload);
        },
        track(next) {
          member.presence = { ...next };
          sync();
          return 'ok';
        },
        async leave() {
          room.delete(member);
          sync();
        },
      };
    },
  };
}

function pair(clock) {
  const hub = createHub();
  const rules = {
    ...RULES,
    lobbyMs: 1000,
    roundMs: 2000,
    digestPerSec: 0,
    eatCooldown: 0,
    fullnessSlow: 0,
    passCooldown: 0,
  };
  const shared = {
    connect: hub.connect,
    now: () => clock.t,
    pace: 0,
    roomCode: 'abcd',
  };
  const a = createOnlineTable({ name: 'Pippa', look: { hat: 'beret' } }, rules, {
    ...shared,
    clientId: 'AAAA',
    joinedAt: 10,
  });
  const b = createOnlineTable({ name: 'Bram', look: { hat: 'toque', ears: 'floppy' } }, rules, {
    ...shared,
    clientId: 'BBBB',
    joinedAt: 20,
  });
  return { hub, a, b, rules };
}

async function reachMatch(clock, a, b) {
  a.skipLobby();
  clock.t += 700;
  a.tick();
  b.tick();
  clock.t += 600;
  a.tick();
  const guest = b.tick();
  const host = a.tick();
  return { host, guest };
}

test('a bad slip never opens a channel', async () => {
  let called = false;
  const table = createOnlineTable({ name: 'Pippa', look: {} }, RULES, {
    roomCode: 'nope',
    connect: async () => {
      called = true;
      throw new Error('should not connect');
    },
  });
  assert.equal(await table.open(), false);
  assert.equal(called, false);
});

test('two players share a room, see each other, and score on the host clock', async () => {
  const clock = { t: 5000 };
  const { hub, a, b } = pair(clock);
  assert.equal(await a.open(), true);
  assert.equal(await b.open(), true);
  assert.deepEqual(hub.joined, ['elf-candy-contest:ABCD', 'elf-candy-contest:ABCD']);

  a.tick();
  const lobby = b.tick();
  assert.equal(lobby.mode, 'lobby');
  assert.equal(lobby.roomCode, 'ABCD');
  assert.equal(lobby.seats[0].name, 'Pippa');
  assert.equal(lobby.seats[0].look.hat, 'beret');
  assert.equal(lobby.seats[1].name, 'Bram');
  assert.equal(lobby.seats[1].you, true);
  assert.equal(lobby.seats[1].look.hat, 'toque');
  assert.equal(lobby.seats[1].look.ears, 'floppy');
  assert.equal(lobby.seats[2], null);
  assert.equal(lobby.hosting, false);

  const { host, guest } = await reachMatch(clock, a, b);
  assert.equal(host.mode, 'match');
  assert.equal(guest.mode, 'match');
  assert.equal(host.seats.filter((seat) => seat && seat.kind === 'ai').length, 2);
  assert.equal(guest.seats[1].name, 'Bram');
  assert.equal(guest.seats[0].name, 'Pippa');

  const eaten = b.eat();
  assert.equal(eaten.accepted, true);
  assert.ok(eaten.points > 0);
  b.tick();
  a.tick();
  const seen = b.tick();
  const hostView = a.tick();
  assert.equal(hostView.seats[1].score, eaten.points);
  assert.equal(seen.seats[1].score, eaten.points);
  assert.equal(seen.seats[1].bites, 1);
  assert.ok(seen.seats[1].fullness > 0);

  const pippa = a.eat();
  a.tick();
  const onBram = b.tick();
  assert.equal(onBram.seats[0].score, pippa.points);
  assert.ok(onBram.seats[0].score > 0);
});

test('the next earliest join takes the host when the host leaves', async () => {
  const clock = { t: 8000 };
  const { a, b } = pair(clock);
  await a.open();
  await b.open();
  const { guest } = await reachMatch(clock, a, b);
  assert.equal(guest.mode, 'match');
  assert.equal(guest.hosting, false);
  await a.leave();
  const next = b.tick();
  assert.equal(next.hosting, true);
  assert.equal(next.mode, 'match');
  assert.equal(next.seats[0].name, 'Pippa');
  const eaten = b.eat();
  assert.equal(eaten.accepted, true);
  const after = b.tick();
  assert.equal(after.seats[1].score, eaten.points);
  assert.equal(after.roomCode, 'ABCD');
});

test('a follower follows the next host after the old sequence has moved on', async () => {
  const clock = { t: 4000 };
  const hub = createHub();
  const rules = { ...RULES, lobbyMs: 5000, roundMs: 2000 };
  const shared = { connect: hub.connect, now: () => clock.t, pace: 0, roomCode: 'WXYZ' };
  const a = createOnlineTable({ name: 'Pippa', look: { hat: 'beret' } }, rules, { ...shared, clientId: 'AAAA', joinedAt: 1 });
  const b = createOnlineTable({ name: 'Bram', look: { hat: 'toque' } }, rules, { ...shared, clientId: 'BBBB', joinedAt: 2 });
  const c = createOnlineTable({ name: 'Iva', look: { hat: 'holly' } }, rules, { ...shared, clientId: 'CCCC', joinedAt: 3 });
  await a.open();
  await b.open();
  await c.open();
  for (let i = 0; i < 8; i += 1) a.tick();
  b.tick();
  assert.equal(c.tick().mode, 'lobby');
  await a.leave();
  b.skipLobby();
  b.tick();
  const follower = c.tick();
  assert.equal(follower.mode, 'seating');
  assert.equal(follower.hosting, false);
  assert.equal(b.tick().hosting, true);
});

test('the next host keeps the bout on the shared clock', async () => {
  const clock = { t: 9000 };
  const hub = createHub();
  const rules = {
    ...RULES,
    lobbyMs: 1000,
    roundMs: 5000,
    digestPerSec: 0,
    eatCooldown: 0,
    fullnessSlow: 0,
    passCooldown: 0,
  };
  const shared = { connect: hub.connect, pace: 0, roomCode: 'KLMN' };
  const a = createOnlineTable({ name: 'Pippa', look: {} }, rules, {
    ...shared, now: () => clock.t, clientId: 'AAAA', joinedAt: 1,
  });
  const b = createOnlineTable({ name: 'Bram', look: {} }, rules, {
    ...shared, now: () => clock.t + 20000, clientId: 'BBBB', joinedAt: 2,
  });
  await a.open();
  await b.open();
  const { host } = await reachMatch(clock, a, b);
  assert.equal(host.mode, 'match');
  await a.leave();
  const next = b.tick();
  assert.equal(next.hosting, true);
  assert.equal(next.mode, 'match');
  assert.ok(next.msLeft > 1000);
});

test('a bite the host never accepted is left out of the result', async () => {
  const clock = { t: 5000 };
  const { a, b, rules } = pair(clock);
  await a.open();
  await b.open();
  await reachMatch(clock, a, b);
  const eaten = b.eat();
  assert.equal(eaten.accepted, true);
  assert.ok(eaten.points > 0);
  clock.t += rules.roundMs;
  a.tick();
  const guest = b.tick();
  const host = a.tick();
  assert.equal(guest.mode, 'results');
  const bram = (view) => view.ranked.find((row) => row.name === 'Bram').score;
  assert.equal(bram(guest), bram(host));
  assert.ok(bram(guest) < eaten.points);
});
