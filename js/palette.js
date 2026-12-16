/**
 * Kiln & Holly — the only colors in Elf Candy Contest.
 * UI tokens are repeated in css/workshop.css so the first paint matches.
 * Clay bodies and hair are a closed set of doughs, not a separate rainbow.
 */

export const PALETTE = {
  ink: '#2A1814',
  cocoa: '#4A2C22',
  wood: '#7A4632',
  woodLight: '#9A6244',
  clay: '#C47A52',
  cream: '#F3E2C8',
  paper: '#F7F1E4',
  holly: '#C6453C',
  hollyDeep: '#8C2E28',
  pine: '#1E5C40',
  pineDeep: '#143C2C',
  beet: '#7A3E62',
  beetDeep: '#5C2C48',
  gold: '#E2A33A',
  goldDeep: '#B67B20',
  night: '#243456',
  blush: '#E7A394',
  mint: '#7EBEA4',
  sugar: '#FFF8EE',
  straw: '#E2C56A',
  strawDeep: '#C4A24E',
  floor: '#3E261E',
  wall: '#6A3D2C',
};

export const PLANKS = ['#6A3D2C', '#7A4632', '#623828', '#81503A', '#5E3426'];

export const SKINS = [
  { id: 'dough', label: 'Baker dough', color: '#F0C7A4', shade: '#D9A784' },
  { id: 'peach', label: 'Kiln peach', color: '#E7A88A', shade: '#C98468' },
  { id: 'tan', label: 'Worktop tan', color: '#C48858', shade: '#A56C40' },
  { id: 'cocoa', label: 'Cocoa', color: '#8A5338', shade: '#6B3E28' },
  { id: 'molasses', label: 'Molasses', color: '#5C382C', shade: '#3E241C' },
  { id: 'olive', label: 'Olive clay', color: '#A3A06A', shade: '#7E7A48' },
  { id: 'mint', label: 'Mint clay', color: PALETTE.mint, shade: '#5E9E86' },
  { id: 'plum', label: 'Plum clay', color: '#C48AA8', shade: '#A46A88' },
];

export const HAIR_COLORS = [
  { id: 'ink', label: 'Ink', color: PALETTE.ink, shade: '#140C0A' },
  { id: 'cocoa', label: 'Cocoa', color: '#6B3E2C', shade: PALETTE.cocoa },
  { id: 'straw', label: 'Straw', color: PALETTE.straw, shade: PALETTE.strawDeep },
  { id: 'cream', label: 'Cream', color: PALETTE.cream, shade: '#D7C3A4' },
  { id: 'holly', label: 'Holly', color: PALETTE.holly, shade: PALETTE.hollyDeep },
  { id: 'pine', label: 'Pine', color: PALETTE.pine, shade: PALETTE.pineDeep },
];

export const CLOTH = [
  { id: 'holly', label: 'Holly', color: PALETTE.holly, shade: PALETTE.hollyDeep },
  { id: 'pine', label: 'Pine', color: PALETTE.pine, shade: PALETTE.pineDeep },
  { id: 'beet', label: 'Beet', color: PALETTE.beet, shade: PALETTE.beetDeep },
  { id: 'gold', label: 'Marigold', color: PALETTE.gold, shade: PALETTE.goldDeep },
  { id: 'cream', label: 'Cream', color: PALETTE.cream, shade: '#D7C3A4' },
  { id: 'night', label: 'Night', color: PALETTE.night, shade: '#18243C' },
  { id: 'cocoa', label: 'Cocoa', color: PALETTE.cocoa, shade: PALETTE.ink },
];
