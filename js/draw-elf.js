import { findOption } from './catalog.js';
import { frameOf, paintCustom, paintOval, prefersStill, traceOval } from './draw-clay.js';
import { CLOTH, HAIR_COLORS, PALETTE, SKINS } from './palette.js';
import { lookSeed } from './rng.js';

const HEAD_Y = -116;
const CHEW_HANDS = [
  { x: 64, y: -30 },
  { x: 48, y: -62 },
  { x: 26, y: -84 },
  { x: 30, y: -74 },
  { x: 52, y: -42 },
  { x: 74, y: -16 },
];

function skinOf(look) {
  return findOption(SKINS, look.skin);
}

function hairOf(look) {
  return findOption(HAIR_COLORS, look.hairColor);
}

function clothOf(id) {
  return findOption(CLOTH, id);
}

function poseOf(look, anim) {
  const seed = lookSeed(look);
  const t = anim.t || 0;
  const still = prefersStill();
  const bob = still ? 0 : [0, 1, 1, 0, -1, -1][frameOf(t) % 6];
  const tilt = ((seed % 7) - 3) * 0.008;
  const stunned = !!(anim.stunUntil && t < anim.stunUntil);
  let chew = -1;
  if (!stunned && anim.lastBiteAt >= 0) {
    const since = t - anim.lastBiteAt;
    if (since >= 0 && since < 480) chew = still ? 2 : Math.min(5, Math.floor(since / 80));
  }
  return { seed, bob, tilt, stunned, chew, cheer: !!anim.cheer && !stunned, t };
}

function headBox(shape) {
  if (shape === 'oval') return { rx: 36, ry: 50 };
  if (shape === 'square') return { rx: 46, ry: 39 };
  if (shape === 'pear') return { rx: 38, ry: 48 };
  if (shape === 'heart') return { rx: 42, ry: 46 };
  return { rx: 41, ry: 43 };
}

function traceHead(ctx, shape, rx, ry, seed) {
  if (shape === 'heart') {
    ctx.beginPath();
    ctx.moveTo(0, -ry * 0.55);
    ctx.bezierCurveTo(rx * 0.22, -ry * 1.08, rx * 1.12, -ry * 0.7, rx * 0.84, -ry * 0.02);
    ctx.bezierCurveTo(rx * 0.7, ry * 0.45, rx * 0.28, ry * 0.8, 0, ry);
    ctx.bezierCurveTo(-rx * 0.28, ry * 0.8, -rx * 0.7, ry * 0.45, -rx * 0.84, -ry * 0.02);
    ctx.bezierCurveTo(-rx * 1.12, -ry * 0.7, -rx * 0.22, -ry * 1.08, 0, -ry * 0.55);
    ctx.closePath();
    return;
  }
  if (shape === 'pear') {
    ctx.beginPath();
    ctx.moveTo(0, -ry);
    ctx.bezierCurveTo(rx * 0.58, -ry * 0.98, rx * 0.72, -ry * 0.1, rx * 1.08, ry * 0.32);
    ctx.bezierCurveTo(rx, ry * 0.9, rx * 0.4, ry * 1.02, 0, ry * 0.94);
    ctx.bezierCurveTo(-rx * 0.4, ry * 1.02, -rx, ry * 0.9, -rx * 1.08, ry * 0.32);
    ctx.bezierCurveTo(-rx * 0.72, -ry * 0.1, -rx * 0.58, -ry * 0.98, 0, -ry);
    ctx.closePath();
    return;
  }
  const lump = shape === 'square' ? 0.022 : shape === 'oval' ? 0.04 : 0.055;
  traceOval(ctx, 0, 0, rx, ry, seed, lump);
}

function traceEar(ctx, side, shape) {
  const s = side;
  const reach = shape === 'short' ? 0.58 : 1;
  ctx.beginPath();
  if (shape === 'floppy') {
    ctx.moveTo(s * 24, -6);
    ctx.quadraticCurveTo(s * 62, 8, s * 44, 42);
    ctx.quadraticCurveTo(s * 28, 50, s * 22, 18);
    ctx.quadraticCurveTo(s * 18, 2, s * 22, -6);
    ctx.closePath();
    return;
  }
  ctx.moveTo(s * 22, -2);
  ctx.quadraticCurveTo(s * 66 * reach, -22 * reach, s * 38 * reach, -64 * reach);
  if (shape === 'notch') {
    ctx.lineTo(s * 26 * reach, -34 * reach);
    ctx.quadraticCurveTo(s * 18, -16, s * 20, -2);
  } else {
    ctx.quadraticCurveTo(s * 16 * reach, -26 * reach, s * 20, 0);
  }
  ctx.closePath();
}

function drawEar(ctx, side, shape, skin, seed) {
  if (shape === 'round') {
    paintOval(ctx, side * 38, 2, 14, 16, skin.color, skin.shade, seed + side, { lump: 0.08 });
    paintOval(ctx, side * 40, 4, 6, 8, skin.shade, skin.shade, seed, { grain: false, shadow: false, highlight: false });
    return;
  }
  const reach = shape === 'short' ? 0.58 : 1;
  paintCustom(
    ctx,
    (g) => traceEar(g, side, shape),
    { x: side * 40 * reach, y: shape === 'floppy' ? 16 : -28 * reach, rx: 28, ry: 36, sx: side * 1.4, sy: 2 },
    skin.color,
    skin.shade,
    seed + side,
  );
  paintOval(
    ctx,
    side * (30 * reach),
    shape === 'floppy' ? 10 : -16 * reach,
    6,
    10,
    skin.shade,
    skin.shade,
    seed,
    { grain: false, shadow: false, highlight: false },
  );
}

function drawHair(ctx, look, rx, ry, seed) {
  const hair = hairOf(look);
  const style = look.hair;
  if (style === 'bald') return;
  if (style === 'bowl') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-rx - 8, -ry - 24, rx * 2 + 16, ry * 0.72);
    ctx.clip();
    paintOval(ctx, 0, -8, rx * 0.98, ry * 0.78, hair.color, hair.shade, seed, { lump: 0.05 });
    ctx.restore();
    return;
  }
  if (style === 'curls') {
    const spots = [[0, -ry * 0.78, 14], [-rx * 0.72, -ry * 0.35, 12], [rx * 0.7, -ry * 0.28, 13], [-rx * 0.42, -ry * 0.72, 11], [rx * 0.4, -ry * 0.7, 12]];
    for (let i = 0; i < spots.length; i += 1) {
      const [x, y, r] = spots[i];
      paintOval(ctx, x, y, r, r * 0.92, hair.color, hair.shade, seed + i, { lump: 0.1 });
    }
    return;
  }
  if (style === 'bangs') {
    for (let i = 0; i < 4; i += 1) {
      const x = -rx * 0.55 + i * rx * 0.38;
      paintOval(ctx, x, -ry * 0.48, 12, 14, hair.color, hair.shade, seed + i, { lump: 0.08 });
    }
    return;
  }
  if (style === 'tuft') {
    paintOval(ctx, -rx * 0.55, -ry * 0.55, 14, 18, hair.color, hair.shade, seed, { lump: 0.1 });
    paintOval(ctx, -rx * 0.2, -ry * 0.78, 12, 14, hair.color, hair.shade, seed + 1, { lump: 0.1 });
    return;
  }
  if (style === 'ridge') {
    for (let i = 0; i < 4; i += 1) {
      paintOval(ctx, 0, -ry * 0.35 - i * 12, 8, 12, hair.color, hair.shade, seed + i, { lump: 0.12 });
    }
    return;
  }
  if (style === 'long') {
    paintOval(ctx, -rx * 0.82, 8, 12, 36, hair.color, hair.shade, seed, { lump: 0.07 });
    paintOval(ctx, rx * 0.78, 12, 11, 34, hair.color, hair.shade, seed + 2, { lump: 0.07 });
    paintOval(ctx, 0, -ry * 0.62, rx * 0.72, 16, hair.color, hair.shade, seed + 3, { lump: 0.06 });
  }
}

function drawHat(ctx, look, rx, ry, seed, metrics) {
  const cloth = clothOf(look.hatColor);
  const kind = look.hat;
  if (kind === 'none') {
    metrics.top = -ry - 4;
    return;
  }
  if (kind === 'droop' || kind === 'stocking') {
    const stretch = kind === 'stocking' ? 1.4 : 1;
    const tipX = 28 * stretch;
    const tipY = -ry - 34 * stretch;
    const trace = (g) => {
      g.beginPath();
      g.moveTo(-rx * 0.7, -ry * 0.38);
      g.quadraticCurveTo(-6, tipY - 8, tipX, tipY);
      g.quadraticCurveTo(18, -ry * 0.05, rx * 0.72, -ry * 0.32);
      g.closePath();
    };
    paintCustom(ctx, trace, { x: 10, y: tipY * 0.55, rx: rx, ry: ry + 20 }, cloth.color, cloth.shade, seed);
    paintOval(ctx, 0, -ry * 0.34, rx * 0.96, 11, cloth.color, cloth.shade, seed + 2, { lump: 0.06 });
    paintOval(ctx, tipX, tipY, 12, 11, cloth.color, cloth.shade, seed + 4, { lump: 0.12 });
    if (kind === 'stocking') {
      paintOval(ctx, 8, -ry - 10, 10, 8, cloth.shade, cloth.color, seed + 6, { lump: 0.1, grain: false });
    }
    metrics.top = tipY - 16;
    return;
  }
  if (kind === 'beret') {
    paintOval(ctx, 2, -ry * 0.78, rx * 0.78, 9, cloth.color, cloth.shade, seed + 2, { lump: 0.06 });
    ctx.save();
    ctx.translate(8, -ry - 4);
    ctx.rotate(-0.42);
    paintOval(ctx, 0, 0, rx * 0.86, 12, cloth.color, cloth.shade, seed, { lump: 0.1 });
    ctx.restore();
    paintOval(ctx, rx * 0.55, -ry - 2, 6, 5, cloth.shade, cloth.shade, seed + 1, { lump: 0.1, grain: false });
    metrics.top = -ry - 22;
    return;
  }
  if (kind === 'toque') {
    paintOval(ctx, 0, -ry - 26, rx * 0.7, 34, cloth.color, cloth.shade, seed, { lump: 0.06 });
    paintOval(ctx, 0, -ry * 0.48, rx * 0.98, 12, cloth.color, cloth.shade, seed + 1, { lump: 0.05 });
    metrics.top = -ry - 64;
    return;
  }
  if (kind === 'muffs') {
    for (let i = 0; i < 5; i += 1) {
      const a = Math.PI * 1.08 + (i / 4) * Math.PI * 0.84;
      paintOval(ctx, Math.cos(a) * rx * 0.92, Math.sin(a) * rx * 0.42 - 4, 8, 7, cloth.color, cloth.shade, seed + i, { lump: 0.14 });
    }
    paintOval(ctx, -rx - 2, 4, 13, 15, cloth.color, cloth.shade, seed, { lump: 0.1 });
    paintOval(ctx, rx + 3, 2, 13, 15, cloth.color, cloth.shade, seed + 1, { lump: 0.1 });
    metrics.top = -rx - 10;
    return;
  }
  if (kind === 'holly') {
    for (let i = 0; i < 5; i += 1) {
      const a = Math.PI + (i / 4) * Math.PI;
      const x = Math.cos(a) * rx * 0.72;
      const y = -ry * 0.55 + Math.sin(a) * 10;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      paintOval(ctx, 0, 0, 11, 5, PALETTE.pine, PALETTE.pineDeep, seed + i, { lump: 0.14 });
      ctx.restore();
      if (i % 2 === 0) {
        paintOval(ctx, x, y + 2, 4.5, 4.5, PALETTE.holly, PALETTE.hollyDeep, seed + i, { lump: 0.1, grain: false });
      }
    }
    metrics.top = -ry - 18;
  }
}

function closedEye(ctx, x, y, w) {
  paintOval(ctx, x, y + 2, w * 0.9, w * 0.28, PALETTE.ink, PALETTE.cocoa, 3, {
    lump: 0.12, grain: false, shadow: false, highlight: false,
  });
}

function drawEyes(ctx, look, pose, rx) {
  const skin = skinOf(look);
  const spread = rx * 0.38;
  const lift = (pose.seed % 5) - 2;
  const wide = look.eyes === 'wide';
  const sleepy = look.eyes === 'sleepy';
  const eyeRx = wide ? 12 : 9;
  const eyeRy = sleepy ? 6 : wide ? 12 : 9.5;
  const eyes = [
    { x: -spread, y: -2 + lift, shut: look.eyes === 'wink' || pose.stunned || pose.chew === 2 },
    { x: spread, y: -4, shut: pose.stunned || pose.chew === 2 },
  ];
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  for (const eye of eyes) {
    if (eye.shut) {
      closedEye(ctx, eye.x, eye.y, eyeRx * 0.8);
      continue;
    }
    paintOval(ctx, eye.x, eye.y, eyeRx, eyeRy, PALETTE.paper, skin.shade, pose.seed + eye.x, {
      lump: 0.04,
      grain: false,
      shadow: false,
    });
    if (sleepy) {
      paintOval(ctx, eye.x, eye.y - eyeRy * 0.45, eyeRx, eyeRy * 0.55, skin.color, skin.shade, pose.seed, {
        grain: false,
        shadow: false,
        highlight: false,
        lump: 0.04,
      });
    }
    if (look.eyes === 'star') {
      traceStar(ctx, eye.x, eye.y + 1, 4.2);
      ctx.fillStyle = PALETTE.ink;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.fillStyle = PALETTE.ink;
      ctx.arc(eye.x + 1, eye.y + 1, wide ? 4.2 : 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.fillStyle = PALETTE.sugar;
    ctx.arc(eye.x - 2, eye.y - 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  paintOval(ctx, -spread, -eyeRy - 7, eyeRx * 0.7, 2.4, skin.shade, skin.shade, pose.seed, {
    lump: 0.16, grain: false, shadow: false, highlight: false,
  });
  paintOval(ctx, spread, -eyeRy - 6, eyeRx * 0.65, 2.2, skin.shade, skin.shade, pose.seed + 1, {
    lump: 0.16, grain: false, shadow: false, highlight: false,
  });
}

function traceStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.42;
    const a = -Math.PI / 2 + i * (Math.PI / 5);
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawNose(ctx, look, seed) {
  const skin = skinOf(look);
  if (look.nose === 'bulb') {
    paintOval(ctx, 1, 12, 8, 7, skin.shade, skin.shade, seed, { lump: 0.1, grain: false });
    return;
  }
  if (look.nose === 'slope') {
    ctx.save();
    ctx.translate(2, 10);
    ctx.rotate(0.4);
    paintOval(ctx, 0, 0, 7, 4, skin.shade, skin.shade, seed, { lump: 0.08, grain: false });
    ctx.restore();
    return;
  }
  if (look.nose === 'cherry') {
    paintOval(ctx, 0, 12, 6, 5.5, PALETTE.blush, PALETTE.hollyDeep, seed, { lump: 0.1, grain: false });
    return;
  }
  paintOval(ctx, 0, 11, 5.5, 4.5, skin.shade, skin.shade, seed, { lump: 0.08, grain: false });
}

function drawMouth(ctx, look, pose) {
  const open = look.mouth === 'o' || pose.chew === 0 || pose.chew === 1 || pose.chew === 4 || pose.stunned;
  const y = 26;
  ctx.save();
  ctx.lineCap = 'round';
  if (open) {
    const fat = pose.chew === 1 || pose.stunned ? 1.25 : 1;
    paintOval(ctx, 0, y, (look.mouth === 'grin' ? 12 : 9) * fat, 7 * fat, PALETTE.ink, PALETTE.ink, pose.seed, {
      lump: 0.08,
      grain: false,
      shadow: false,
      highlight: false,
    });
    if (look.mouth === 'tooth' || pose.chew === 1) {
      paintOval(ctx, 0, y - 2, 4, 3, PALETTE.sugar, PALETTE.straw, pose.seed, { lump: 0.1, grain: false, shadow: false });
    }
  } else if (look.mouth === 'pout') {
    paintOval(ctx, 0, y, 5, 4, skinOf(look).shade, PALETTE.ink, pose.seed, { grain: false, shadow: false, highlight: false });
  } else {
    const width = look.mouth === 'grin' ? 14 : 10;
    const skin = skinOf(look);
    paintOval(ctx, 0, y + 1, width, 4.5, PALETTE.ink, PALETTE.cocoa, pose.seed, { lump: 0.12, grain: false, shadow: false, highlight: false });
    paintOval(ctx, 0, y - 1.5, width * 0.7, 3, skin.color, skin.shade, pose.seed + 2, { lump: 0.1, grain: false, shadow: false, highlight: false });
    if (look.mouth === 'tooth') {
      paintOval(ctx, 0, y, 3.5, 2.4, PALETTE.sugar, PALETTE.straw, pose.seed, { lump: 0.1, grain: false, shadow: false });
    }
  }
  ctx.restore();
}

function drawFace(ctx, look, pose, rx, ry) {
  const skin = skinOf(look);
  ctx.save();
  ctx.globalAlpha = look.accessory === 'cheeks' ? 0.7 : 0.22;
  paintOval(ctx, -rx * 0.42, 16, 10, 7, PALETTE.blush, PALETTE.blush, pose.seed, {
    grain: false,
    shadow: false,
    highlight: false,
    lump: 0.08,
  });
  paintOval(ctx, rx * 0.42, 18, 9, 6, PALETTE.blush, PALETTE.blush, pose.seed + 1, {
    grain: false,
    shadow: false,
    highlight: false,
    lump: 0.08,
  });
  ctx.restore();
  if (look.accessory === 'freckles') {
    ctx.fillStyle = skin.shade;
    const dots = [[-16, 14], [-10, 18], [-18, 20], [12, 15], [18, 19], [14, 22]];
    for (const [x, y] of dots) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  drawEyes(ctx, look, pose, rx);
  drawNose(ctx, look, pose.seed);
  drawMouth(ctx, look, pose);
  if (pose.stunned) {
    paintOval(ctx, -rx * 0.38, 14, 12, 9, PALETTE.blush, PALETTE.blush, pose.seed, {
      grain: false, shadow: false, highlight: false,
    });
    paintOval(ctx, rx * 0.4, 14, 12, 9, PALETTE.blush, PALETTE.blush, pose.seed, {
      grain: false, shadow: false, highlight: false,
    });
  }
  if (look.accessory === 'mustache') {
    const hair = hairOf(look);
    paintOval(ctx, -8, 20, 10, 5, hair.color, hair.shade, pose.seed, { lump: 0.14, grain: false });
    paintOval(ctx, 9, 20, 10, 5, hair.color, hair.shade, pose.seed + 1, { lump: 0.14, grain: false });
  }
  if (look.accessory === 'glasses') {
    const spread = rx * 0.38;
    ctx.save();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-spread, -2, 14, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(spread, -4, 14, 11.5, 0, 0, Math.PI * 2);
    ctx.moveTo(-spread + 14, -2);
    ctx.lineTo(spread - 14, -3);
    ctx.stroke();
    ctx.restore();
  }
  if (look.accessory === 'bow') {
    const cloth = clothOf(look.hatColor);
    paintOval(ctx, rx * 0.78, -6, 10, 7, cloth.color, cloth.shade, pose.seed, { lump: 0.12 });
    paintOval(ctx, rx * 0.78 + 12, -4, 9, 6, cloth.color, cloth.shade, pose.seed + 1, { lump: 0.12 });
    paintOval(ctx, rx * 0.78 + 6, -5, 4, 4, cloth.shade, cloth.shade, pose.seed, { grain: false, highlight: false });
  }
  void ry;
}

function drawBody(ctx, look, pose, fullness) {
  const cloth = clothOf(look.outfitColor);
  const stuff = Math.max(0, Math.min(1, (fullness || 0) / 100));
  const puff = (pose.stunned ? 0.16 : 0) + stuff * 0.1;
  const rx = 50 * (1 + puff);
  const ry = 42 * (1 + puff * 0.85);
  const y = -40 + pose.bob * 0.45;
  const shirt = look.outfit === 'overalls' ? PALETTE.cream : cloth.color;
  const shirtShade = look.outfit === 'overalls' ? '#D7C3A4' : cloth.shade;
  paintOval(ctx, 0, y, rx, ry, shirt, shirtShade, pose.seed, { lump: 0.045 });

  if (look.outfit === 'tunic') {
    paintOval(ctx, 0, y + 2, 9, 20, cloth.shade, cloth.shade, pose.seed + 4, { lump: 0.12, highlight: false });
  } else if (look.outfit === 'sweater') {
    for (let i = 0; i < 3; i += 1) {
      paintOval(ctx, 0, y - 8 + i * 12, rx * 0.55, 4, cloth.shade, cloth.shade, pose.seed + i, {
        lump: 0.14, highlight: false, grain: false,
      });
    }
  } else if (look.outfit === 'apron') {
    paintOval(ctx, 0, y + 6, rx * 0.62, ry * 0.72, PALETTE.cream, '#D7C3A4', pose.seed + 2, { lump: 0.05 });
    paintOval(ctx, 0, y + 16, 10, 8, cloth.color, cloth.shade, pose.seed, { lump: 0.08, grain: false });
  } else if (look.outfit === 'overalls') {
    paintOval(ctx, 0, y + 10, rx * 0.92, ry * 0.7, cloth.color, cloth.shade, pose.seed + 2, { lump: 0.06 });
    paintOval(ctx, -26, -62, 6, 22, cloth.color, cloth.shade, pose.seed + 5, { lump: 0.1, highlight: false });
    paintOval(ctx, 24, -62, 6, 22, cloth.color, cloth.shade, pose.seed + 6, { lump: 0.1, highlight: false });
    paintOval(ctx, -24, -78, 7, 6, cloth.shade, cloth.shade, pose.seed, { grain: false, highlight: false });
    paintOval(ctx, 25, -78, 7, 6, cloth.shade, cloth.shade, pose.seed, { grain: false, highlight: false });
  }

  if (look.accessory === 'scarf') {
    paintOval(ctx, 0, -70, 24, 10, clothOf(look.hatColor).color, clothOf(look.hatColor).shade, pose.seed, { lump: 0.08 });
    paintOval(ctx, 16, -48, 8, 18, clothOf(look.hatColor).color, clothOf(look.hatColor).shade, pose.seed + 1, { lump: 0.1 });
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(-12, -73, 24, 4);
  }
  if (look.accessory === 'bell') {
    paintOval(ctx, 0, -62, 16, 6, cloth.shade, PALETTE.ink, pose.seed, { lump: 0.05, grain: false });
    paintOval(ctx, 8, -56, 6, 6, PALETTE.gold, PALETTE.goldDeep, pose.seed, { lump: 0.1 });
  }
}

function drawArm(ctx, from, to, cloth, skin, seed) {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  const elbow = { x: mx + (-dy / len) * 16, y: my + (dx / len) * 8 };
  const samples = [];
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    const a = t < 0.5 ? from : elbow;
    const b = t < 0.5 ? elbow : to;
    const u = t < 0.5 ? t * 2 : (t - 0.5) * 2;
    samples.push({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  }
  const trace = (g) => {
    const left = [];
    const right = [];
    samples.forEach((p, i) => {
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(samples.length - 1, i + 1)];
      const vx = next.x - prev.x;
      const vy = next.y - prev.y;
      const mag = Math.hypot(vx, vy) || 1;
      const rad = 9 + Math.sin(seed * 0.7 + i * 1.3) * 1.6;
      left.push({ x: p.x + (-vy / mag) * rad, y: p.y + (vx / mag) * rad });
      right.push({ x: p.x - (-vy / mag) * rad, y: p.y - (vx / mag) * rad });
    });
    g.beginPath();
    g.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i += 1) g.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i -= 1) g.lineTo(right[i].x, right[i].y);
    g.closePath();
  };
  paintCustom(ctx, trace, {
    x: elbow.x, y: elbow.y, rx: 28, ry: 14, sx: 1.4, sy: 2,
  }, cloth.color, cloth.shade, seed);
  paintOval(ctx, to.x, to.y, 9, 8, skin.color, skin.shade, seed, { lump: 0.12 });
}

function hands(pose) {
  if (pose.stunned) return { right: { x: 78, y: 2 }, left: { x: -76, y: 4 } };
  if (pose.cheer) return { right: { x: 20, y: -178 }, left: { x: -68, y: -34 } };
  if (pose.chew >= 0) return { right: CHEW_HANDS[pose.chew], left: { x: -72, y: -20 + pose.bob } };
  return { right: { x: 76, y: -16 + pose.bob }, left: { x: -74, y: -18 + pose.bob } };
}

/**
 * Draw one elf. `pass` is 'back' (body and head), 'front' (arms), or 'all'.
 * anchorY is the table line. The figure grows upward from there.
 */
export function drawElf(ctx, look, x, anchorY, scale, anim, pass = 'all') {
  const safe = look;
  const pose = poseOf(safe, anim);
  const skin = skinOf(safe);
  const metrics = { top: -150 };
  ctx.save();
  ctx.translate(Math.round(x), Math.round(anchorY));
  ctx.rotate(pose.tilt);
  ctx.scale(scale, scale);

  if (pass !== 'front') {
    ctx.save();
    ctx.fillStyle = 'rgba(42, 24, 20, 0.22)';
    traceOval(ctx, 4, 8, 36, 10, pose.seed, 0.08);
    ctx.fill();
    ctx.restore();
    drawBody(ctx, safe, pose, anim.fullness);
    paintOval(ctx, 0, -86, 16, 11, skin.color, skin.shade, pose.seed + 8, { lump: 0.12 });
    ctx.save();
    ctx.translate(0, HEAD_Y + pose.bob);
    if (pose.chew === 1) ctx.scale(1.05, 0.93);
    if (pose.chew === 2 || pose.chew === 3) ctx.scale(1.08, 0.86);
    const box = headBox(safe.face);
    drawEar(ctx, -1, safe.ears, skin, pose.seed);
    drawEar(ctx, 1, safe.ears, skin, pose.seed + 3);
    const trace = (g) => traceHead(g, safe.face, box.rx, box.ry, pose.seed);
    if (safe.face === 'heart' || safe.face === 'pear') {
      paintCustom(ctx, trace, { x: 0, y: 0, rx: box.rx, ry: box.ry }, skin.color, skin.shade, pose.seed);
    } else {
      paintOval(ctx, 0, 0, box.rx, box.ry, skin.color, skin.shade, pose.seed, {
        lump: safe.face === 'square' ? 0.022 : safe.face === 'oval' ? 0.04 : 0.055,
      });
    }
    drawHair(ctx, safe, box.rx, box.ry, pose.seed);
    drawHat(ctx, safe, box.rx, box.ry, pose.seed, metrics);
    drawFace(ctx, safe, pose, box.rx, box.ry);
    ctx.restore();
  }

  if (pass !== 'back') {
    const cloth = clothOf(safe.outfitColor);
    const held = hands(pose);
    drawArm(ctx, { x: -46, y: -64 + pose.bob }, held.left, cloth, skin, pose.seed + 5);
    drawArm(ctx, { x: 46, y: -62 + pose.bob }, held.right, cloth, skin, pose.seed + 6);
  }

  ctx.restore();
  return {
    x: Math.round(x),
    hatTop: Math.round(anchorY + (HEAD_Y + metrics.top + pose.bob) * scale),
  };
}

export function drawPuff(ctx, x, y, time) {
  const hop = frameOf(time) % 2 === 0 ? 0 : -3;
  paintOval(ctx, x + hop, y, 16, 12, PALETTE.cream, PALETTE.blush, 2, { lump: 0.16 });
  paintOval(ctx, x + 16, y - 8 + hop, 10, 8, PALETTE.paper, PALETTE.cream, 3, { lump: 0.14 });
  paintOval(ctx, x + 8, y + 8 + hop, 7, 6, '#D7C3A4', PALETTE.blush, 4, { lump: 0.12, grain: false });
  ctx.save();
  ctx.font = '800 12px Nunito, sans-serif';
  ctx.fillStyle = PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('oof', x + 8, y + hop);
  ctx.restore();
}
