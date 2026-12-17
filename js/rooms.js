import { BRAINS, RIVAL_NAMES, randomLook, sanitizeLook, sanitizeName } from './catalog.js';
import { mulberry32, shuffle } from './rng.js';

/**
 * Room slips and the one channel this game is allowed to join.
 * A room code is four marks from a bench alphabet (no 0/O or 1/I).
 * The channel is always elf-candy-contest:<code>. Nothing else.
 */

export const CHANNEL_PREFIX = 'elf-candy-contest';
export const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const QUICK_WINDOW_MS = 180000;

export function isRoomCode(code) {
  return typeof code === 'string'
    && code.length === 4
    && [...code].every((mark) => ROOM_ALPHABET.includes(mark));
}

export function normalizeRoomCode(raw) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed.includes(':') || trimmed.toLowerCase().includes(CHANNEL_PREFIX)) return '';
  const code = trimmed
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
  return isRoomCode(code) ? code : '';
}

export function channelName(room) {
  const code = normalizeRoomCode(room);
  if (!isRoomCode(code)) {
    throw new Error('Room channel must be elf-candy-contest:<room>');
  }
  return `${CHANNEL_PREFIX}:${code}`;
}

export function isGameChannel(name) {
  if (typeof name !== 'string' || !name.startsWith(`${CHANNEL_PREFIX}:`)) return false;
  return isRoomCode(name.slice(CHANNEL_PREFIX.length + 1));
}

export function makeRoomCode(rng = Math.random) {
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    const index = Math.min(ROOM_ALPHABET.length - 1, Math.floor(rng() * ROOM_ALPHABET.length));
    code += ROOM_ALPHABET[index];
  }
  return code;
}

export function makeClientId(rng = Math.random) {
  let id = '';
  for (let i = 0; i < 8; i += 1) {
    const index = Math.min(ROOM_ALPHABET.length - 1, Math.floor(rng() * ROOM_ALPHABET.length));
    id += ROOM_ALPHABET[index];
  }
  return id;
}

/** Same three-minute window, same slip, so Quick play can meet without a server list. */
export function quickPlayCode(now = Date.now()) {
  let n = Math.floor(Number(now) / QUICK_WINDOW_MS);
  if (!Number.isFinite(n) || n < 0) n = 0;
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code = ROOM_ALPHABET[n % ROOM_ALPHABET.length] + code;
    n = Math.floor(n / ROOM_ALPHABET.length);
  }
  return code;
}

function cmp(a, b) {
  const left = String(a);
  const right = String(b);
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

export function dedupeMembers(members) {
  const map = new Map();
  for (const member of members || []) {
    if (!member || !member.clientId) continue;
    const clientId = String(member.clientId);
    const next = { ...member, clientId, joinedAt: Number(member.joinedAt) || 0 };
    const prev = map.get(clientId);
    if (!prev || next.joinedAt < prev.joinedAt) map.set(clientId, next);
  }
  return [...map.values()];
}

/** Lowest presence join time wins. A tie goes to the smaller client id. */
export function electHost(members) {
  const list = dedupeMembers(members);
  if (!list.length) return null;
  list.sort((a, b) => a.joinedAt - b.joinedAt || cmp(a.clientId, b.clientId));
  return list[0].clientId;
}

/**
 * Humans sit in join order. Empty stools become house rivals from the same
 * sculpting parts the solo table uses. The roster is locked when seating starts.
 */
export function fillRoster(seed, humans) {
  const sorted = dedupeMembers(humans)
    .sort((a, b) => a.joinedAt - b.joinedAt || cmp(a.clientId, b.clientId))
    .slice(0, 4)
    .map((human) => ({
      id: String(human.clientId),
      clientId: String(human.clientId),
      name: sanitizeName(human.name),
      look: sanitizeLook(human.look),
      kind: 'human',
      brain: null,
    }));
  const rng = mulberry32((Number(seed) >>> 0) || 1);
  const taken = new Set(sorted.map((seat) => seat.name.toLowerCase()));
  let names = RIVAL_NAMES.filter((entry) => !taken.has(entry.toLowerCase()));
  if (names.length < 4) names = RIVAL_NAMES.slice();
  names = shuffle(names, rng);
  const brains = shuffle(Object.keys(BRAINS), rng);
  let ai = 0;
  while (sorted.length < 4) {
    sorted.push({
      id: `rival-${ai}`,
      clientId: null,
      name: names[ai % names.length],
      look: randomLook(rng),
      kind: 'ai',
      brain: brains[ai % brains.length],
    });
    ai += 1;
  }
  return sorted;
}

export function membersFromPresence(state) {
  if (!state || typeof state !== 'object') return [];
  const members = [];
  for (const [key, metas] of Object.entries(state)) {
    const list = Array.isArray(metas) ? metas : [metas];
    for (const meta of list) {
      if (!meta || typeof meta !== 'object') continue;
      members.push({
        clientId: String(meta.clientId || key),
        name: meta.name,
        look: meta.look,
        joinedAt: Number(meta.joinedAt) || 0,
        ready: Boolean(meta.ready),
      });
    }
  }
  return dedupeMembers(members);
}
