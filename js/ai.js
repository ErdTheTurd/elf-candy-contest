import { makeRoster } from './catalog.js';
import { mixSeed, mulberry32 } from './rng.js';
import { RULES, project } from './sim.js';

/**
 * Rival brains. They only emit eat/pass/wait. The host (here, this tab)
 * turns that into input-log entries. A networked host would do the same
 * and broadcast the entries; clients would not run brains of their own.
 */
export function chooseAction(profile, seat, candy, t, memory, rules = RULES) {
  if (t < memory.nextAt) return null;
  if (seat.stunned || seat.cooling) {
    memory.nextAt = t + 50;
    return null;
  }
  const room = 100 - seat.fullness;
  const holdMs = candy.fill > room ? ((candy.fill - room) / rules.digestPerSec) * 1000 : 0;

  if (profile === 'greedy') {
    memory.nextAt = t + 50;
    return 'eat';
  }

  if (profile === 'careful') {
    if (holdMs > 650) {
      memory.nextAt = t + 50;
      return 'pass';
    }
    if (holdMs > 0) {
      memory.nextAt = t + 100;
      return null;
    }
    if (seat.fullness >= 76 && candy.fill > 10) {
      memory.nextAt = t + 120;
      return null;
    }
    memory.nextAt = t + 90;
    return 'eat';
  }

  if (profile === 'bold') {
    if (holdMs > 280) {
      memory.nextAt = t + 50;
      return 'pass';
    }
    if (holdMs > 0) {
      memory.nextAt = t + 80;
      return null;
    }
    memory.nextAt = t + 70;
    return 'eat';
  }

  const roll = memory.rng();
  memory.nextAt = t + 70 + Math.floor(memory.rng() * 180);
  if (candy.fill > room) return 'pass';
  if (roll < 0.14) return 'pass';
  if (roll < 0.28) return null;
  return 'eat';
}

export function simulateMatch(seed, humanFn, rules = RULES) {
  const roster = makeRoster(seed, { name: 'Crumb', look: {} });
  const config = { seed, roster, rules };
  const inputs = [];
  const memory = roster.map((_, index) => ({
    nextAt: 0,
    rng: mulberry32(mixSeed(seed, index + 3, 11)),
  }));
  for (let t = 0; t <= rules.roundMs; t += 50) {
    const view = project(config, inputs, t);
    for (let i = 0; i < roster.length; i += 1) {
      const seat = view.seats[i];
      const action = i === 0
        ? humanFn(seat, seat.candy, t)
        : chooseAction(roster[i].brain, seat, seat.candy, t, memory[i], rules);
      if (!action || seat.stunned || seat.cooling) continue;
      inputs.push({ seat: i, t, action });
    }
  }
  return { roster, result: project(config, inputs, rules.roundMs) };
}
