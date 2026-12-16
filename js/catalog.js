import { CLOTH, HAIR_COLORS, SKINS } from './palette.js';
import { mulberry32, shuffle } from './rng.js';

export const FACES = [
  { id: 'round', label: 'Round' },
  { id: 'oval', label: 'Oval' },
  { id: 'square', label: 'Soft square' },
  { id: 'pear', label: 'Pear' },
  { id: 'heart', label: 'Heart' },
];

export const EYES = [
  { id: 'bead', label: 'Bead' },
  { id: 'sleepy', label: 'Sleepy' },
  { id: 'wide', label: 'Wide' },
  { id: 'star', label: 'Star' },
  { id: 'wink', label: 'Wink' },
];

export const NOSES = [
  { id: 'button', label: 'Button' },
  { id: 'bulb', label: 'Bulb' },
  { id: 'slope', label: 'Slope' },
  { id: 'cherry', label: 'Cherry' },
];

export const MOUTHS = [
  { id: 'smile', label: 'Smile' },
  { id: 'grin', label: 'Grin' },
  { id: 'pout', label: 'Pout' },
  { id: 'tooth', label: 'Tooth' },
  { id: 'o', label: 'Little o' },
];

export const HAIR = [
  { id: 'bald', label: 'Bald cap' },
  { id: 'bowl', label: 'Bowl' },
  { id: 'tuft', label: 'Side tuft' },
  { id: 'curls', label: 'Curls' },
  { id: 'long', label: 'Long sides' },
  { id: 'ridge', label: 'Ridge' },
  { id: 'bangs', label: 'Bangs' },
];

export const HATS = [
  { id: 'droop', label: 'Droop cap' },
  { id: 'stocking', label: 'Stocking' },
  { id: 'beret', label: 'Beret' },
  { id: 'muffs', label: 'Muffs' },
  { id: 'holly', label: 'Holly crown' },
  { id: 'toque', label: 'Toque' },
  { id: 'none', label: 'Bare head' },
];

export const OUTFITS = [
  { id: 'tunic', label: 'Tunic' },
  { id: 'sweater', label: 'Sweater' },
  { id: 'apron', label: 'Apron' },
  { id: 'overalls', label: 'Overalls' },
];

export const EARS = [
  { id: 'long', label: 'Long point' },
  { id: 'short', label: 'Short point' },
  { id: 'round', label: 'Round' },
  { id: 'floppy', label: 'Floppy' },
  { id: 'notch', label: 'Notched' },
];

export const ACCESSORIES = [
  { id: 'none', label: 'None' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'bow', label: 'Bow' },
  { id: 'glasses', label: 'Glasses' },
  { id: 'bell', label: 'Bell' },
  { id: 'freckles', label: 'Freckles' },
  { id: 'cheeks', label: 'Rosy cheeks' },
  { id: 'mustache', label: 'Mustache' },
];

export const CREATOR_GROUPS = [
  { key: 'skin', label: 'Skin', kind: 'color', options: SKINS },
  { key: 'face', label: 'Face', kind: 'chip', options: FACES },
  { key: 'ears', label: 'Ears', kind: 'chip', options: EARS },
  { key: 'eyes', label: 'Eyes', kind: 'chip', options: EYES },
  { key: 'nose', label: 'Nose', kind: 'chip', options: NOSES },
  { key: 'mouth', label: 'Mouth', kind: 'chip', options: MOUTHS },
  { key: 'hair', label: 'Hair', kind: 'chip', options: HAIR },
  { key: 'hairColor', label: 'Hair color', kind: 'color', options: HAIR_COLORS },
  { key: 'hat', label: 'Hat', kind: 'chip', options: HATS },
  { key: 'hatColor', label: 'Hat color', kind: 'color', options: CLOTH },
  { key: 'outfit', label: 'Outfit', kind: 'chip', options: OUTFITS },
  { key: 'outfitColor', label: 'Outfit color', kind: 'color', options: CLOTH },
  { key: 'accessory', label: 'Extra', kind: 'chip', options: ACCESSORIES },
];

/** Points are the bite. Fill is how hard it hits the stomach. Weights sum to 100. */
export const CANDIES = [
  { id: 'pearl', name: 'Sugar pearl', points: 4, fill: 5, weight: 26, heft: 'light' },
  { id: 'mint', name: 'Peppermint', points: 10, fill: 8, weight: 30, heft: 'modest' },
  { id: 'drop', name: 'Gumdrop', points: 18, fill: 12, weight: 22, heft: 'hefty' },
  { id: 'truffle', name: 'Cocoa truffle', points: 30, fill: 18, weight: 14, heft: 'heavy' },
  { id: 'star', name: 'Star toffee', points: 48, fill: 26, weight: 8, heft: 'dangerous' },
];

export const RIVAL_NAMES = [
  'Nib Hollis',
  'Puck Marzipan',
  'Lumen Croft',
  'Tilly Scone',
  'Bram Toffee',
  'Sable Mint',
  'Otto Crumb',
  'Fern Nougat',
  'Pippa Clove',
  'Juniper Holt',
  'Calder Spice',
  'Moss Quinn',
  'Iva Snowdrop',
  'Kel Bramble',
  'Rook Anise',
  'Dessa Peel',
  'Harlow Fig',
  'Tam Brine',
  'Wren Cobbler',
  'Solly Peel',
  'Marnie Wick',
  'Joss Barley',
  'Ned Caraway',
  'Posy Flint',
];

export const BRAINS = {
  greedy: 'hasty',
  careful: 'patient',
  bold: 'bold',
  erratic: 'wild',
};

export const DEFAULT_LOOK = {
  skin: 'peach',
  face: 'round',
  eyes: 'bead',
  nose: 'button',
  mouth: 'smile',
  hair: 'curls',
  hairColor: 'cocoa',
  hat: 'droop',
  hatColor: 'holly',
  outfit: 'tunic',
  outfitColor: 'pine',
  ears: 'long',
  accessory: 'cheeks',
};

export const HOUSE = [
  { name: 'Pippa Clove', look: { ...DEFAULT_LOOK } },
  {
    name: 'Bram Toffee',
    look: {
      skin: 'cocoa',
      face: 'square',
      eyes: 'sleepy',
      nose: 'bulb',
      mouth: 'grin',
      hair: 'bowl',
      hairColor: 'ink',
      hat: 'beret',
      hatColor: 'beet',
      outfit: 'sweater',
      outfitColor: 'gold',
      ears: 'short',
      accessory: 'mustache',
    },
  },
  {
    name: 'Iva Snowdrop',
    look: {
      skin: 'dough',
      face: 'heart',
      eyes: 'star',
      nose: 'cherry',
      mouth: 'smile',
      hair: 'bangs',
      hairColor: 'straw',
      hat: 'muffs',
      hatColor: 'pine',
      outfit: 'overalls',
      outfitColor: 'night',
      ears: 'round',
      accessory: 'freckles',
    },
  },
];

const LOOK_LISTS = {
  skin: SKINS,
  face: FACES,
  eyes: EYES,
  nose: NOSES,
  mouth: MOUTHS,
  hair: HAIR,
  hairColor: HAIR_COLORS,
  hat: HATS,
  hatColor: CLOTH,
  outfit: OUTFITS,
  outfitColor: CLOTH,
  ears: EARS,
  accessory: ACCESSORIES,
};

export function findOption(list, id) {
  return list.find((item) => item.id === id) || list[0];
}

export function sanitizeLook(input) {
  const look = { ...DEFAULT_LOOK };
  if (!input || typeof input !== 'object') return look;
  for (const key of Object.keys(DEFAULT_LOOK)) {
    const list = LOOK_LISTS[key];
    if (list.some((item) => item.id === input[key])) look[key] = input[key];
  }
  return look;
}

export function sanitizeName(raw) {
  const clean = String(raw ?? '')
    .replace(/[^A-Za-z0-9 '’-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return clean || 'Crumb';
}

export function randomLook(rng = Math.random) {
  const pick = (list) => list[Math.floor(rng() * list.length)].id;
  return sanitizeLook({
    skin: pick(SKINS),
    face: pick(FACES),
    eyes: pick(EYES),
    nose: pick(NOSES),
    mouth: pick(MOUTHS),
    hair: pick(HAIR),
    hairColor: pick(HAIR_COLORS),
    hat: pick(HATS),
    hatColor: pick(CLOTH),
    outfit: pick(OUTFITS),
    outfitColor: pick(CLOTH),
    ears: pick(EARS),
    accessory: pick(ACCESSORIES),
  });
}

export function makeRoster(seed, player) {
  const rng = mulberry32(seed);
  const name = sanitizeName(player.name);
  let names = RIVAL_NAMES.filter((entry) => entry.toLowerCase() !== name.toLowerCase());
  if (names.length < 3) names = RIVAL_NAMES.slice();
  names = shuffle(names, rng);
  const brains = shuffle(['careful', 'greedy', 'bold', 'erratic'], rng).slice(0, 3);
  return [
    { id: 'you', name, look: sanitizeLook(player.look), kind: 'human', brain: null },
    ...brains.map((brain, index) => ({
      id: `rival-${index}`,
      name: names[index],
      look: randomLook(rng),
      kind: 'ai',
      brain,
    })),
  ];
}
