import { CANDIES } from './catalog.js';
import { mixSeed, mulberry32 } from './rng.js';

/**
 * Bout rules.
 * Fullness rises on every bite and digests only while you are not burping.
 * The bite that crosses 100 scores nothing, drops you to stunFullness, and
 * freezes you. Passing spends time and skips the candy on the plate.
 * project() is pure: the same seed and input log always yield the same scores.
 */
export const RULES = {
  roundMs: 30000,
  lobbyMs: 60000,
  seats: 4,
  digestPerSec: 22,
  stunMs: 1800,
  stunFullness: 70,
  eatCooldown: 55,
  fullnessSlow: 1.6,
  passCooldown: 420,
  overfillPoints: 0,
};

export function candyAt(config, seat, index) {
  const script = config.script && config.script[seat];
  if (script && script.length) {
    const id = script[Math.min(index, script.length - 1)];
    return CANDIES.find((candy) => candy.id === id) || CANDIES[0];
  }
  const rng = mulberry32(mixSeed(config.seed, seat + 1, index + 1));
  const total = CANDIES.reduce((sum, candy) => sum + candy.weight, 0);
  let pick = rng() * total;
  for (const candy of CANDIES) {
    pick -= candy.weight;
    if (pick < 0) return candy;
  }
  return CANDIES[0];
}

function emptySeat() {
  return {
    score: 0,
    fullness: 0,
    stunUntil: 0,
    cooldownUntil: 0,
    candyIndex: 0,
    lastBiteAt: -1,
    lastPassAt: -1,
    stuns: 0,
    bites: 0,
    passes: 0,
  };
}

/**
 * Fold an input log into seat state at time `now`.
 * Inputs are { seat, t, action: 'eat' | 'pass' } on the host clock.
 * Digest does not run during a burp stun.
 */
export function project(config, inputs, now) {
  const rules = config.rules;
  const tEnd = Math.max(0, Math.min(now, rules.roundMs));
  const seats = config.roster.map(() => emptySeat());
  const events = inputs
    .filter((event) => event && event.t >= 0 && event.t <= tEnd && event.seat >= 0 && event.seat < seats.length)
    .slice()
    .sort((a, b) => a.t - b.t || a.seat - b.seat);

  let cursor = 0;
  function settle(toTime) {
    if (toTime <= cursor) {
      cursor = toTime;
      return;
    }
    for (const seat of seats) {
      const digestStart = Math.max(cursor, seat.stunUntil);
      if (toTime > digestStart) {
        const dt = (toTime - digestStart) / 1000;
        seat.fullness = Math.max(0, seat.fullness - rules.digestPerSec * dt);
      }
    }
    cursor = toTime;
  }

  for (const event of events) {
    settle(event.t);
    const seat = seats[event.seat];
    if (event.t < seat.stunUntil || event.t < seat.cooldownUntil) continue;
    if (event.action === 'pass') {
      seat.candyIndex += 1;
      seat.passes += 1;
      seat.lastPassAt = event.t;
      seat.cooldownUntil = event.t + rules.passCooldown;
      continue;
    }
    if (event.action !== 'eat') continue;
    const candy = candyAt(config, event.seat, seat.candyIndex);
    const next = seat.fullness + candy.fill;
    seat.candyIndex += 1;
    seat.bites += 1;
    seat.lastBiteAt = event.t;
    if (next >= 100) {
      seat.score += rules.overfillPoints;
      seat.fullness = rules.stunFullness;
      seat.stunUntil = event.t + rules.stunMs;
      seat.cooldownUntil = seat.stunUntil;
      seat.stuns += 1;
    } else {
      seat.score += candy.points;
      seat.fullness = next;
      seat.cooldownUntil = event.t + rules.eatCooldown + next * rules.fullnessSlow;
    }
  }
  settle(tEnd);

  return {
    t: tEnd,
    remaining: rules.roundMs - tEnd,
    seats: seats.map((seat, index) => ({
      ...seat,
      candy: candyAt(config, index, seat.candyIndex),
      stunned: tEnd < seat.stunUntil,
      cooling: tEnd < seat.cooldownUntil,
    })),
  };
}

export function rankSeats(roster, projected) {
  return projected.seats
    .map((seat, index) => ({
      index,
      name: roster[index].name,
      look: roster[index].look,
      kind: roster[index].kind,
      score: seat.score,
      stuns: seat.stuns,
      bites: seat.bites,
      passes: seat.passes,
    }))
    .sort((a, b) => b.score - a.score || a.stuns - b.stuns || b.bites - a.bites || a.name.localeCompare(b.name));
}

export function formatClock(ms) {
  const safe = Math.max(0, ms);
  const total = Math.ceil(safe / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
