import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseAction, simulateMatch } from '../js/ai.js';
import { makeRoster, sanitizeLook, sanitizeName } from '../js/catalog.js';
import { createLocalTable } from '../js/session.js';
import { RULES, candyAt, project, rankSeats } from '../js/sim.js';

function scripted(rules, script, inputs, now) {
  const roster = [
    { name: 'Crumb', look: {}, kind: 'human' },
    { name: 'Nib', look: {}, kind: 'ai' },
  ];
  return project({ seed: 1, roster, rules, script }, inputs, now);
}

test('digest lowers fullness and pauses during a burp', () => {
  const quiet = { ...RULES, digestPerSec: 10, eatCooldown: 0, fullnessSlow: 0, passCooldown: 0 };
  const afterBite = scripted(quiet, { 0: ['pearl'] }, [{ seat: 0, t: 0, action: 'eat' }], 200);
  assert.ok(Math.abs(afterBite.seats[0].fullness - 3) < 0.02);

  const stunRules = { ...RULES, digestPerSec: 0, eatCooldown: 0, fullnessSlow: 0 };
  const stuffed = scripted(
    stunRules,
    { 0: ['star', 'star', 'star', 'star'] },
    [0, 1, 2, 3].map((t) => ({ seat: 0, t, action: 'eat' })),
    100,
  );
  assert.equal(stuffed.seats[0].score, 48 * 3);
  assert.equal(stuffed.seats[0].stuns, 1);
  assert.equal(stuffed.seats[0].fullness, RULES.stunFullness);
  assert.equal(stuffed.seats[0].stunned, true);

  const during = scripted(
    { ...stunRules, digestPerSec: 40 },
    { 0: ['star', 'star', 'star', 'star'] },
    [0, 1, 2, 3].map((t) => ({ seat: 0, t, action: 'eat' })),
    400,
  );
  assert.equal(during.seats[0].fullness, RULES.stunFullness);
});

test('a burp rejects the next bite and pass spends time without points', () => {
  const rules = { ...RULES, digestPerSec: 0, eatCooldown: 0, fullnessSlow: 0 };
  const stunned = scripted(
    rules,
    { 0: ['star', 'star', 'star', 'star', 'pearl'] },
    [0, 1, 2, 3, 50].map((t) => ({ seat: 0, t, action: 'eat' })),
    80,
  );
  assert.equal(stunned.seats[0].bites, 4);
  assert.equal(stunned.seats[0].score, 144);

  const passed = scripted(
    rules,
    { 0: ['truffle', 'pearl'] },
    [
      { seat: 0, t: 0, action: 'pass' },
      { seat: 0, t: 100, action: 'pass' },
    ],
    150,
  );
  assert.equal(passed.seats[0].score, 0);
  assert.equal(passed.seats[0].passes, 1);
  assert.equal(passed.seats[0].candyIndex, 1);
  assert.equal(passed.seats[0].candy.id, 'pearl');
});

test('the same log always projects the same score', () => {
  const roster = makeRoster(42, { name: 'Crumb', look: {} });
  const config = { seed: 42, roster, rules: RULES };
  const inputs = [
    { seat: 0, t: 80, action: 'eat' },
    { seat: 0, t: 400, action: 'eat' },
    { seat: 1, t: 120, action: 'pass' },
    { seat: 0, t: 900, action: 'eat' },
  ];
  const forward = project(config, inputs, 5000);
  const backward = project(config, inputs.slice().reverse(), 5000);
  assert.deepEqual(
    forward.seats.map((seat) => [seat.score, seat.candyIndex, seat.stuns]),
    backward.seats.map((seat) => [seat.score, seat.candyIndex, seat.stuns]),
  );
  assert.equal(forward.seats[2].candy.id, candyAt(config, 2, forward.seats[2].candyIndex).id);
  assert.equal(candyAt(config, 2, 4).id, candyAt({ ...config }, 2, 4).id);
});

test('careful chewing beats reckless mashing on average', () => {
  let careful = 0;
  let mash = 0;
  const seeds = 24;
  for (let i = 0; i < seeds; i += 1) {
    const memory = { nextAt: 0, rng: () => 0.5 };
    careful += simulateMatch(1000 + i, (seat, candy, t) => chooseAction('careful', seat, candy, t, memory)).result.seats[0].score;
    mash += simulateMatch(1000 + i, (seat) => (seat.stunned || seat.cooling ? null : 'eat')).result.seats[0].score;
  }
  const carefulMean = careful / seeds;
  const mashMean = mash / seeds;
  assert.ok(
    carefulMean > mashMean * 1.12,
    `careful ${carefulMean.toFixed(1)} vs mash ${mashMean.toFixed(1)}`,
  );
});

test('skip closes the lobby without waiting out the minute', () => {
  const table = createLocalTable({ name: 'Crumb', look: {} }, RULES);
  const waiting = table.tick(1000);
  assert.equal(waiting.mode, 'lobby');
  assert.ok(waiting.msLeft > 50000);
  table.skipLobby();
  const filling = table.tick(1200);
  assert.equal(filling.mode, 'seating');
  assert.equal(filling.seats[0].name, 'Crumb');
  assert.equal(filling.seats[3], null);
});

test('roster and names stay inside the creator parts', () => {
  const roster = makeRoster(7, { name: '  Pippa   Clove!! ', look: { hat: 'nope', ears: 'floppy' } });
  assert.equal(roster.length, 4);
  assert.equal(roster[0].name, 'Pippa Clove');
  assert.equal(roster[0].look.hat, 'droop');
  assert.equal(roster[0].look.ears, 'floppy');
  const names = new Set(roster.map((seat) => seat.name));
  assert.equal(names.size, 4);
  assert.equal(sanitizeName('   '), 'Crumb');
  assert.equal(sanitizeLook(null).skin, 'peach');
  const ranked = rankSeats(roster, {
    seats: roster.map((_, index) => ({ score: index, stuns: 0, bites: 1, passes: 0 })),
  });
  assert.equal(ranked[0].score, 3);
});
