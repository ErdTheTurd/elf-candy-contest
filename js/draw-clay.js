/**
 * Plasticine masses. Each blob is a lump with a key light from the upper left,
 * a pressed shadow, a thumb smudge, and a little stop-motion boil.
 * No ink outline.
 */

let reduce = false;
let clayFrame = 0;
let allowBoil = true;
const mixCache = new Map();

if (typeof matchMedia === 'function') {
  const query = matchMedia('(prefers-reduced-motion: reduce)');
  reduce = query.matches;
  query.addEventListener?.('change', () => {
    reduce = query.matches;
  });
}

export function prefersStill() {
  return reduce;
}

export function frameOf(time) {
  return Math.floor(time / 80);
}

export function setClayFrame(time) {
  clayFrame = reduce ? 0 : Math.floor(time / 80);
}

function parseHex(hex) {
  const h = hex.replace('#', '');
  if (h.length < 6) return null;
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function mixHex(a, b, t) {
  if (!a || a[0] !== '#' || !b || b[0] !== '#') return a;
  const key = `${a}|${b}|${t}`;
  const hit = mixCache.get(key);
  if (hit) return hit;
  const A = parseHex(a);
  const B = parseHex(b);
  if (!A || !B) return a;
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  const out = `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  mixCache.set(key, out);
  return out;
}

function boilShift(seed) {
  if (!allowBoil || reduce) return { x: 0, y: 0 };
  const s = seed || 1;
  const x = Math.sin(s * 1.7 + clayFrame * 2.3) * 0.65;
  const y = Math.cos(s * 2.1 + clayFrame * 1.7) * 0.5;
  return { x, y };
}

export function traceOval(ctx, x, y, rx, ry, seed, lump = 0.08) {
  const steps = 22;
  const s = seed || 1;
  const boilAmp = allowBoil && !reduce ? 0.016 : 0;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1
      + Math.sin(a * 3 + s * 0.17) * lump
      + Math.sin(a * 5 + s * 0.41) * lump * 0.45
      + Math.sin(a * 2 + s + clayFrame * 0.85) * boilAmp;
    const px = x + Math.cos(a) * rx * wob;
    const py = y + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function smudges(ctx, x, y, rx, ry, shade, seed) {
  if (rx < 7) return;
  ctx.save();
  ctx.strokeStyle = shade;
  ctx.lineWidth = Math.max(0.6, rx * 0.045);
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.5;
  const count = 2 + (Math.abs(seed) % 2);
  for (let i = 0; i < count; i += 1) {
    const ang = ((seed * 0.9 + i * 1.8 + (allowBoil ? clayFrame * 0.4 : 0)) % 5.2);
    const rad = rx * (0.22 + i * 0.13);
    ctx.beginPath();
    ctx.arc(x - rx * 0.08, y - ry * 0.02, rad, ang, ang + 0.85);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.34;
  ctx.beginPath();
  const nick = ((seed % 5) - 2) * 0.08 * rx;
  ctx.moveTo(x + rx * 0.05 + nick, y + ry * 0.02);
  ctx.quadraticCurveTo(x + rx * 0.2, y + ry * 0.12, x + rx * 0.16, y + ry * 0.22);
  ctx.stroke();
  ctx.restore();
}

function lint(ctx, x, y, rx, ry, color, shade, seed) {
  if (rx < 9) return;
  ctx.save();
  const bits = [
    [0.18, 0.12, shade],
    [-0.22, 0.2, '#F4E2C4'],
  ];
  bits.forEach((bit, i) => {
    if (Math.abs(Math.sin(seed * 3 + i * 9)) < 0.45) return;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = bit[2];
    const px = x + rx * bit[0] + Math.sin(seed + i);
    const py = y + ry * bit[1];
    ctx.fillRect(px, py, 1.1, 0.8);
  });
  ctx.restore();
}

function litMass(ctx, x, y, rx, ry, color, shade, seed, lump) {
  ctx.save();
  ctx.globalAlpha = 0.55;
  traceOval(ctx, x + rx * 0.22, y + ry * 0.28, rx * 0.78, ry * 0.7, seed + 1, lump);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.globalAlpha = 0.5;
  traceOval(ctx, x - rx * 0.16, y - ry * 0.2, rx * 0.72, ry * 0.64, seed + 2, lump * 0.8);
  ctx.fillStyle = mixHex(color, '#F4E2C4', 0.28);
  ctx.fill();
  ctx.globalAlpha = 0.72;
  traceOval(ctx, x - rx * 0.3, y - ry * 0.32, Math.max(1.2, rx * 0.26), Math.max(1, ry * 0.18), seed + 3, 0.12);
  ctx.fillStyle = mixHex(color, '#F4E2C4', 0.62);
  ctx.fill();
  if (ry > 6) {
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.04, y + ry * 0.46, rx * 0.62, Math.max(1.5, ry * 0.2), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  smudges(ctx, x, y, rx, ry, shade, seed);
  lint(ctx, x, y, rx, ry, color, shade, seed);
}

export function paintOval(ctx, x, y, rx, ry, color, shade, seed, opts = {}) {
  if (!(rx > 0.4 && ry > 0.4)) return;
  const prev = allowBoil;
  if (opts.boil === false) allowBoil = false;
  const shift = boilShift(seed || 1);
  const px = x + shift.x;
  const py = y + shift.y;
  const lump = opts.lump ?? 0.085;
  const shadow = opts.shadow ?? true;
  const grain = opts.grain ?? rx > 7;
  const highlight = opts.highlight ?? true;
  ctx.save();
  if (shadow && rx > 4 && color[0] === '#') {
    ctx.globalAlpha = 0.22;
    traceOval(ctx, px + rx * 0.14, py + ry * 0.2, rx * 1.02, ry * 0.9, seed, lump);
    ctx.fillStyle = shade && shade[0] === '#' ? shade : '#3C241C';
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  traceOval(ctx, px, py, rx, ry, seed, lump);
  ctx.fillStyle = color;
  ctx.fill();
  if (color[0] === '#' && (grain || highlight)) {
    ctx.clip();
    if (highlight) litMass(ctx, px, py, rx, ry, color, shade && shade[0] === '#' ? shade : '#3C241C', seed || 1, lump);
    else if (grain) smudges(ctx, px, py, rx, ry, shade && shade[0] === '#' ? shade : '#3C241C', seed || 1);
  }
  ctx.restore();
  allowBoil = prev;
}

export function paintCustom(ctx, trace, box, color, shade, seed, opts = {}) {
  const prev = allowBoil;
  if (opts.boil === false) allowBoil = false;
  const shift = boilShift(seed || 1);
  ctx.save();
  ctx.translate((box.sx ?? 1.5) + shift.x, (box.sy ?? 2) + shift.y);
  trace(ctx);
  ctx.fillStyle = shade;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(shift.x, shift.y);
  trace(ctx);
  ctx.fillStyle = color;
  ctx.fill();
  if (opts.highlight !== false && color && color[0] === '#') {
    ctx.clip();
    litMass(
      ctx,
      box.x,
      box.y,
      Math.max(4, box.rx),
      Math.max(4, box.ry),
      color,
      shade && shade[0] === '#' ? shade : '#3C241C',
      seed || 1,
      0.07,
    );
  }
  ctx.restore();
  allowBoil = prev;
}

export function traceRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
