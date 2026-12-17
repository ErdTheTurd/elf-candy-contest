import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CHANNEL_PREFIX,
  QUICK_WINDOW_MS,
  channelName,
  electHost,
  fillRoster,
  isGameChannel,
  isRoomCode,
  makeRoomCode,
  membersFromPresence,
  normalizeRoomCode,
  quickPlayCode,
} from '../js/rooms.js';

test('room codes are four bench marks and channels stay on the one prefix', () => {
  assert.equal(normalizeRoomCode(' ab-cd '), 'ABCD');
  assert.equal(normalizeRoomCode('abcd'), 'ABCD');
  assert.equal(isRoomCode('ABCD'), true);
  assert.equal(normalizeRoomCode('AB0D'), '');
  assert.equal(normalizeRoomCode('AB1D'), '');
  assert.equal(normalizeRoomCode('ABID'), '');
  assert.equal(normalizeRoomCode('ABOD'), '');
  assert.equal(normalizeRoomCode('ABC'), '');
  assert.equal(normalizeRoomCode('ABCDE'), 'ABCD');
  assert.equal(channelName('abcd'), `${CHANNEL_PREFIX}:ABCD`);
  assert.equal(isGameChannel('elf-candy-contest:ABCD'), true);
  assert.equal(isGameChannel('elf-candy-contest:ABC'), false);
  assert.equal(isGameChannel('lobby:ABCD'), false);
  assert.equal(isGameChannel('elf-candy-contest-ABCD'), false);
  assert.throws(() => channelName('nope'), /elf-candy-contest/);
  assert.throws(() => channelName('elf-candy-contest:ABCD'), /elf-candy-contest/);
  const code = makeRoomCode(() => 0);
  assert.equal(code, 'AAAA');
  assert.equal(channelName(code), 'elf-candy-contest:AAAA');
  const mixed = makeRoomCode((n => () => n++)(0.5));
  assert.equal(isRoomCode(mixed), true);
  assert.equal(mixed.split('').every((mark) => !'01IO'.includes(mark)), true);
});

test('quick play keeps one slip for three minutes', () => {
  const start = Math.floor(1_700_000_000_000 / QUICK_WINDOW_MS) * QUICK_WINDOW_MS;
  const first = quickPlayCode(start);
  assert.equal(quickPlayCode(start + QUICK_WINDOW_MS - 1), first);
  assert.notEqual(quickPlayCode(start + QUICK_WINDOW_MS), first);
  assert.equal(isRoomCode(first), true);
  assert.equal(channelName(first), `elf-candy-contest:${first}`);
});

test('the earliest presence join hosts, and a tie breaks on client id', () => {
  const members = [
    { clientId: 'BBBB', joinedAt: 20 },
    { clientId: 'CCCC', joinedAt: 10 },
    { clientId: 'AAAA', joinedAt: 10 },
  ];
  assert.equal(electHost(members), 'AAAA');
  assert.equal(electHost(members.filter((member) => member.clientId !== 'AAAA')), 'CCCC');
  assert.equal(electHost([]), null);
  const state = {
    BBBB: [{ clientId: 'BBBB', joinedAt: 5, name: 'Bram', presence_ref: 'x' }],
    AAAA: [
      { clientId: 'AAAA', joinedAt: 9, name: 'late' },
      { clientId: 'AAAA', joinedAt: 4, name: 'Pippa' },
    ],
  };
  const parsed = membersFromPresence(state);
  assert.equal(parsed.length, 2);
  assert.equal(electHost(parsed), 'AAAA');
  assert.equal(parsed.find((member) => member.clientId === 'AAAA').joinedAt, 4);
});

test('humans keep their stools and looks, rivals fill the rest', () => {
  const roster = fillRoster(7, [
    { clientId: 'late', name: 'Bram', look: { hat: 'toque', ears: 'floppy' }, joinedAt: 50 },
    { clientId: 'early', name: '  Pippa   Clove!! ', look: { hat: 'beret' }, joinedAt: 10 },
  ]);
  assert.equal(roster.length, 4);
  assert.equal(roster[0].clientId, 'early');
  assert.equal(roster[0].name, 'Pippa Clove');
  assert.equal(roster[0].kind, 'human');
  assert.equal(roster[0].look.hat, 'beret');
  assert.equal(roster[1].name, 'Bram');
  assert.equal(roster[1].look.hat, 'toque');
  assert.equal(roster[1].look.ears, 'floppy');
  assert.equal(roster[2].kind, 'ai');
  assert.equal(roster[3].kind, 'ai');
  assert.equal(new Set(roster.map((seat) => seat.name)).size, 4);
  assert.equal(roster.some((seat) => seat.name === 'Pippa Clove' && seat.kind === 'ai'), false);
});
