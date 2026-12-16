import { HOUSE } from './catalog.js';
import { frameOf, paintCustom, paintOval, traceOval, traceRoundRect } from './draw-clay.js';
import { drawElf, drawPuff } from './draw-elf.js';
import { PALETTE, PLANKS } from './palette.js';
import { mulberry32 } from './rng.js';

const crumbRng = mulberry32(99);
const CRUMBS = Array.from({ length: 16 }, () => ({
  x: 0.08 + crumbRng() * 0.84,
  y: 0.25 + crumbRng() * 0.6,
  r: 1.1 + crumbRng() * 1.5,
  light: crumbRng() > 0.45,
}));

let roomCache = null;

function paintRoom(ctx, w, h) {
  let x = 0;
  let i = 0;
  while (x < w) {
    const width = 42 + ((i * 37) % 30);
    ctx.fillStyle = PLANKS[i % PLANKS.length];
    ctx.fillRect(x, 0, width + 1, h);
    ctx.strokeStyle = 'rgba(42, 24, 20, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.35, 0);
    ctx.quadraticCurveTo(x + width * 0.55, h * 0.45, x + width * 0.32, h);
    ctx.stroke();
    if (i % 3 === 0) {
      const ky = 80 + ((i * 97) % Math.max(1, Math.floor(h * 0.7)));
      paintOval(ctx, x + width * 0.5, ky, 8, 6, 'rgba(42, 24, 20, 0.28)', 'rgba(42, 24, 20, 0.28)', i, {
        lump: 0.2,
        shadow: false,
        highlight: false,
        grain: false,
      });
    }
    x += width;
    i += 1;
  }

  const glow = ctx.createRadialGradient(w * 0.48, h * 0.16, 30, w * 0.5, h * 0.42, w * 0.72);
  glow.addColorStop(0, 'rgba(247, 241, 228, 0.16)');
  glow.addColorStop(1, 'rgba(247, 241, 228, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  const windowX = Math.max(70, w - 108);
  const windowY = 118;
  const windowR = 46;
  ctx.save();
  traceOval(ctx, windowX, windowY, windowR, windowR * 0.96, 4, 0.04);
  ctx.fillStyle = PALETTE.night;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = PALETTE.paper;
  const stars = [[-18, -16], [10, -22], [24, 6], [-8, 16], [4, 4], [-26, 8], [16, 22]];
  for (const [sx, sy] of stars) {
    ctx.beginPath();
    ctx.arc(windowX + sx, windowY + sy, sx > 0 ? 2.1 : 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  paintOval(ctx, windowX - 14, windowY - 8, 12, 11, PALETTE.cream, PALETTE.straw, 6, { lump: 0.1 });
  ctx.save();
  ctx.lineWidth = 12;
  ctx.strokeStyle = PALETTE.woodLight;
  traceOval(ctx, windowX, windowY, windowR + 10, windowR + 8, 5, 0.045);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  traceOval(ctx, windowX, windowY, windowR + 10, windowR + 8, 5, 0.045);
  ctx.stroke();
  ctx.restore();

  // A short shelf of clay jars, high on the left so the bench stays clear.
  ctx.fillStyle = PALETTE.cocoa;
  ctx.fillRect(18, 168, 132, 8);
  paintOval(ctx, 48, 150, 14, 18, PALETTE.cream, PALETTE.goldDeep, 2, { lump: 0.07 });
  paintOval(ctx, 86, 148, 16, 20, PALETTE.pine, PALETTE.pineDeep, 3, { lump: 0.07 });
  paintOval(ctx, 120, 152, 12, 15, PALETTE.holly, PALETTE.hollyDeep, 4, { lump: 0.08 });
}

function roomLayer(w, h, dpr) {
  const key = `${Math.round(w)}x${Math.round(h)}@${dpr}`;
  if (roomCache && roomCache.key === key) return roomCache.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintRoom(ctx, w, h);
  roomCache = { key, canvas };
  return canvas;
}

export function drawWorkshop(ctx, w, h, time, dpr) {
  ctx.drawImage(roomLayer(w, h, dpr), 0, 0, w, h);
  drawLights(ctx, w, time);
}

function drawLights(ctx, w, time) {
  ctx.save();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  for (let x = 0; x <= w; x += 24) {
    ctx.lineTo(x, 26 + Math.sin(x * 0.045) * 7);
  }
  ctx.stroke();
  const colors = [PALETTE.holly, PALETTE.gold, PALETTE.pine, PALETTE.cream, PALETTE.beet];
  for (let i = 0, x = 34; x < w - 10; x += 70, i += 1) {
    const y = 34 + Math.sin(x * 0.045) * 7;
    const dark = Math.floor(time / 180 + i) % 6 === 0;
    paintOval(ctx, x, y, 8, 10, dark ? PALETTE.cocoa : colors[i % colors.length], PALETTE.ink, i + 2, {
      lump: 0.14,
      grain: false,
    });
  }
  ctx.restore();
}

function layoutBench(w, h, count, insets) {
  const top = insets.top ?? 12;
  const bottom = insets.bottom ?? 12;
  const labelBand = insets.labelBand ?? 0;
  const usableH = Math.max(90, h - top - bottom - labelBand);
  const margin = Math.max(8, w * 0.03);
  const slot = (w - margin * 2) / count;
  const heightDiv = labelBand > 40 ? 304 : 268;
  const scale = Math.max(0.34, Math.min(1.12, slot / 156, (usableH - 16) / heightDiv));
  const frontY = h - bottom - 2;
  const backY = frontY - Math.max(34, 62 * scale);
  const seats = [];
  for (let i = 0; i < count; i += 1) {
    const x = margin + slot * (i + 0.5);
    seats.push({
      x,
      anchorY: backY + 8,
      plateX: x,
      plateY: backY + (frontY - backY) * 0.62,
      scale,
      slot,
    });
  }
  return { seats, frontY, backY, margin, scale, slot };
}

function drawTable(ctx, w, h, layout) {
  const { frontY, backY, margin } = layout;
  const left = margin - 6;
  const right = w - margin + 6;
  const inset = Math.min(36, (right - left) * 0.06);
  const trace = (g) => {
    g.beginPath();
    g.moveTo(left, frontY);
    g.lineTo(right, frontY);
    g.lineTo(right - inset, backY);
    g.lineTo(left + inset, backY);
    g.closePath();
  };
  paintCustom(ctx, trace, {
    x: w / 2,
    y: (frontY + backY) / 2,
    rx: (right - left) / 2,
    ry: (frontY - backY) / 2,
    sx: 0,
    sy: 4,
  }, PALETTE.wood, PALETTE.cocoa, 8, { highlight: false });

  ctx.save();
  trace(ctx);
  ctx.clip();
  ctx.strokeStyle = 'rgba(154, 98, 68, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i += 1) {
    const y = backY + 10 + i * ((frontY - backY) / 4);
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.quadraticCurveTo(w / 2, y + 4, right, y - 2);
    ctx.stroke();
  }
  const span = right - left;
  for (const crumb of CRUMBS) {
    ctx.fillStyle = crumb.light ? 'rgba(247, 241, 228, 0.55)' : 'rgba(42, 24, 20, 0.28)';
    ctx.beginPath();
    ctx.arc(left + crumb.x * span, backY + crumb.y * (frontY - backY), crumb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = PALETTE.cocoa;
  ctx.beginPath();
  ctx.moveTo(left, frontY);
  ctx.lineTo(right, frontY);
  ctx.lineTo(right - 2, frontY + Math.max(8, 10 * layout.scale));
  ctx.lineTo(left + 2, frontY + Math.max(8, 10 * layout.scale));
  ctx.closePath();
  ctx.fill();
}

function drawPlate(ctx, x, y, rx, ry, you) {
  paintOval(ctx, x, y + 3, rx, ry, you ? PALETTE.gold : PALETTE.clay, PALETTE.cocoa, 3, { lump: 0.05, grain: false });
  paintOval(ctx, x, y, rx * 0.86, ry * 0.78, PALETTE.cream, '#D7C3A4', 4, { lump: 0.06 });
}

function drawCandy(ctx, candy, x, y, scale, time, lastBiteAt) {
  if (!candy) return;
  let squash = 1;
  if (lastBiteAt >= 0) {
    const since = time - lastBiteAt;
    if (since >= 0 && since < 160) squash = since < 80 ? 0.7 : 1.06;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale * squash);
  if (candy.id === 'pearl') {
    paintOval(ctx, 0, 0, 7, 7, PALETTE.sugar, PALETTE.straw, 2, { lump: 0.12 });
  } else if (candy.id === 'mint') {
    ctx.save();
    traceOval(ctx, 0, 0, 14, 12, 3, 0.05);
    ctx.clip();
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 16, i * (Math.PI / 3), (i + 0.55) * (Math.PI / 3));
      ctx.closePath();
      ctx.fillStyle = i % 2 ? PALETTE.holly : PALETTE.sugar;
      ctx.fill();
    }
    ctx.restore();
    paintOval(ctx, -4, -4, 4, 3, 'rgba(247,241,228,0.7)', PALETTE.sugar, 1, { grain: false, shadow: false });
  } else if (candy.id === 'drop') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-16, -16, 32, 18);
    ctx.clip();
    paintOval(ctx, 0, 0, 13, 14, PALETTE.beet, PALETTE.beetDeep, 5, { lump: 0.08 });
    ctx.restore();
    paintOval(ctx, 0, 2, 13, 4, PALETTE.beetDeep, PALETTE.beetDeep, 6, { grain: false, highlight: false, lump: 0.05 });
  } else if (candy.id === 'truffle') {
    paintOval(ctx, 0, 0, 12, 11, PALETTE.cocoa, PALETTE.ink, 7, { lump: 0.08 });
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.quadraticCurveTo(0, -7, 3, 1);
    ctx.quadraticCurveTo(6, 6, 1, 6);
    ctx.stroke();
  } else if (candy.id === 'star') {
    const trace = (g) => {
      g.beginPath();
      for (let i = 0; i < 10; i += 1) {
        const radius = (i % 2 === 0 ? 15 : 6.5) * (1 + Math.sin(i + 1) * 0.04);
        const a = -Math.PI / 2 + i * (Math.PI / 5);
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    };
    paintCustom(ctx, trace, { x: 0, y: 0, rx: 16, ry: 16, sx: 1, sy: 2 }, PALETTE.gold, PALETTE.goldDeep, 9);
  }
  ctx.restore();
}

function fitName(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > max) trimmed = trimmed.slice(0, -1);
  return `${trimmed}…`;
}

function drawTag(ctx, text, x, y, maxWidth, you) {
  ctx.save();
  ctx.font = '800 13px Nunito, sans-serif';
  const label = fitName(ctx, text, maxWidth - 14);
  const width = Math.min(maxWidth, ctx.measureText(label).width + 16);
  const height = 20;
  ctx.fillStyle = you ? PALETTE.holly : PALETTE.cream;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  traceRoundRect(ctx, x - width / 2, y, width, height, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = you ? PALETTE.paper : PALETTE.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + height / 2 + 0.5);
  ctx.restore();
  return y + height;
}

export function drawBenchScene(ctx, w, h, view, time, insets, pops) {
  const count = view.seats.length;
  const layout = layoutBench(w, h, count, {
    ...insets,
    labelBand: view.showScores ? 72 : 0,
  });
  const anchors = [];
  const hatTops = [];

  for (let i = 0; i < count; i += 1) {
    const spot = layout.seats[i];
    if (view.seats[i]) continue;
    paintOval(ctx, spot.x, spot.anchorY - 78 * spot.scale, 24 * spot.scale, 32 * spot.scale, PALETTE.wood, PALETTE.cocoa, i + 3, {
      lump: 0.07,
    });
  }

  for (let i = 0; i < count; i += 1) {
    const spot = layout.seats[i];
    const seat = view.seats[i];
    if (!seat) {
      hatTops.push(spot.anchorY - 120 * spot.scale);
      continue;
    }
    const metrics = drawElf(ctx, seat.look, spot.x, spot.anchorY, spot.scale, {
      t: time,
      lastBiteAt: seat.lastBiteAt ?? -1,
      stunUntil: seat.stunned ? time + 500 : 0,
      fullness: seat.fullness,
    }, 'back');
    hatTops.push(metrics.hatTop);
  }

  drawTable(ctx, w, h, layout);

  for (let i = 0; i < count; i += 1) {
    const spot = layout.seats[i];
    const seat = view.seats[i];
    const you = !!(seat && seat.you);
    const plateRx = (you ? 26 : 18) * spot.scale;
    const plateY = you ? spot.plateY + 8 * spot.scale : spot.plateY;
    drawPlate(ctx, spot.plateX, plateY, plateRx, plateRx * 0.42, you);
    if (view.showCandy && seat && seat.candy) {
      drawCandy(ctx, seat.candy, spot.plateX, plateY - 1, Math.max(0.62, spot.scale * (you ? 1.05 : 0.9)), time, seat.lastBiteAt ?? -1);
    }
    anchors.push({
      x: spot.plateX,
      y: plateY,
      labelX: spot.x,
      labelY: hatTops[i] ?? plateY,
    });
  }

  for (let i = 0; i < count; i += 1) {
    const spot = layout.seats[i];
    const seat = view.seats[i];
    if (!seat) continue;
    drawElf(ctx, seat.look, spot.x, spot.anchorY, spot.scale, {
      t: time,
      lastBiteAt: seat.lastBiteAt ?? -1,
      stunUntil: seat.stunned ? time + 500 : 0,
      fullness: seat.fullness,
    }, 'front');
    if (seat.stunned) drawPuff(ctx, spot.x + 28 * spot.scale, hatTops[i] + 36 * spot.scale, time);
  }

  if (view.showNames !== false) {
    const ceiling = (insets.top ?? 8) + 2;
    const stack = view.showScores ? 34 : 0;
    const highest = hatTops.length ? Math.min(...hatTops) : ceiling + 48;
    const sharedRow = view.showScores ? Math.max(ceiling, highest - 8 - stack - 20) : null;
    for (let i = 0; i < count; i += 1) {
      const spot = layout.seats[i];
      const seat = view.seats[i];
      const tagMax = Math.max(48, spot.slot - 12);
      const tagY = sharedRow ?? Math.max(ceiling, hatTops[i] - 28);
      if (anchors[i]) {
        anchors[i].labelX = spot.x;
        anchors[i].labelY = tagY;
      }
      if (!seat) {
        drawTag(ctx, 'Open', spot.x, tagY, tagMax, false);
        continue;
      }
      const below = drawTag(ctx, seat.name, spot.x, tagY, tagMax, seat.you);
      if (view.showScores) {
        ctx.save();
        ctx.font = '400 18px Modak, Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = PALETTE.ink;
        ctx.fillText(String(seat.score), spot.x + 1, below + 2);
        ctx.fillStyle = seat.you ? PALETTE.holly : PALETTE.goldDeep;
        ctx.fillText(String(seat.score), spot.x, below + 1);
        ctx.restore();
        const meterW = Math.min(54, tagMax * 0.72);
        const meterX = spot.x - meterW / 2;
        const meterY = below + 22;
        ctx.fillStyle = PALETTE.paper;
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        traceRoundRect(ctx, meterX, meterY, meterW, 8, 3);
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = seat.stunned || seat.fullness > 85 ? PALETTE.holly : seat.fullness > 55 ? PALETTE.gold : PALETTE.pine;
        ctx.fillRect(meterX, meterY, meterW * Math.max(0, Math.min(1, seat.fullness / 100)), 8);
        ctx.restore();
        ctx.stroke();
      }
    }
  }

  drawFloating(ctx, pops, time);
  return { anchors };
}

function drawFloating(ctx, pops, now) {
  if (!pops || !pops.length) return;
  ctx.save();
    ctx.font = '400 20px Modak, Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const pop of pops) {
    const age = now - pop.born;
    if (age < 0 || age > 760) continue;
    const step = Math.floor(age / 80);
    ctx.globalAlpha = step > 6 ? 0.4 : 1;
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(pop.text, pop.x + 1, pop.y - step * 5 + 1);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(pop.text, pop.x, pop.y - step * 5);
  }
  ctx.restore();
}

export function drawTitleCast(ctx, w, h, time, insets) {
  const seats = HOUSE.map((person, index) => {
    const slot = (time + index * 840) % 2800;
    const chewing = slot < 460;
    return {
      name: person.name,
      look: person.look,
      you: false,
      score: 0,
      fullness: 0,
      candy: null,
      stunned: false,
      lastBiteAt: chewing ? time - slot : -1,
    };
  });
  return drawBenchScene(ctx, w, h, {
    seats,
    showCandy: false,
    showScores: false,
    showNames: true,
  }, time, insets, []);
}

export function drawPortrait(ctx, w, h, look, time) {
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(0, 0, w, h);
  for (let x = 0, i = 0; x < w; x += 36, i += 1) {
    ctx.fillStyle = PLANKS[i % PLANKS.length];
    ctx.fillRect(x, 0, 38, h);
  }
  paintOval(ctx, w / 2, h * 0.86, w * 0.28, 14, PALETTE.cocoa, PALETTE.ink, 2, { lump: 0.05 });
  const scale = Math.min(w / 230, h / 300);
  const chewSlot = time % 2600;
  drawElf(ctx, look, w / 2, h * 0.78, scale, {
    t: time,
    lastBiteAt: chewSlot < 480 ? time - chewSlot : -1,
    stunUntil: 0,
    fullness: 0,
  }, 'all');
}

export function drawPodium(ctx, w, h, time, ranked, insets) {
  const order = [ranked[1], ranked[0], ranked[2]].filter(Boolean);
  const heights = ranked[1] ? [108, 156, 84] : [156];
  const colors = [PALETTE.cream, PALETTE.gold, PALETTE.beet];
  const shades = ['#D7C3A4', PALETTE.goldDeep, PALETTE.beetDeep];
  const labels = ['2', '1', '3'];
  const ceiling = (insets.top ?? 56) + 2;
  const base = Math.min(h - (insets.bottom ?? 20) - 4, h * 0.74);
  const gap = Math.min(176, (w - 48) / 3.2);
  const center = w / 2;
  const xs = order.length === 3 ? [center - gap, center, center + gap] : [center];
  const placed = [];
  const crumbs = frameOf(time);

  order.forEach((person, i) => {
    const blockH = heights[i] || 120;
    const x = xs[i];
    const top = base - blockH;
    const room = top - ceiling - 8;
    const scaleCap = Math.max(0.4, Math.min(0.92, room / 230));
    const scale = Math.min(scaleCap, w / 1100) * (i === 1 && order.length === 3 ? 1.05 : 0.9);
    const half = 50 * scale;
    ctx.fillStyle = shades[i] || PALETTE.cocoa;
    ctx.fillRect(x - half + 5, top + 6, half * 2, blockH);
    ctx.fillStyle = colors[i] || PALETTE.gold;
    ctx.fillRect(x - half, top, half * 2, blockH);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(x - half, top, half * 2, blockH);

    const cheer = person.index === ranked[0].index && ranked.filter((row) => row.score === ranked[0].score).length === 1;
    const metrics = drawElf(ctx, person.look, x, top + 14, scale, {
      t: time,
      lastBiteAt: -1,
      stunUntil: 0,
      fullness: 0,
      cheer: cheer && i === (order.length === 3 ? 1 : 0),
    }, 'all');
    placed.push({ person, x, metrics, top, blockH, half, label: labels[i] || String(i + 1) });
  });

  placed.forEach((spot) => {
    ctx.fillStyle = PALETTE.ink;
    ctx.font = '400 34px Modak, Nunito, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(spot.label, spot.x, spot.top + spot.blockH * 0.72);
    drawTag(ctx, spot.person.name, spot.x, Math.max(ceiling, spot.metrics.hatTop - 24), 148, false);
  });

  if (!prefersReduced()) {
    const winnerX = xs[order.length === 3 ? 1 : 0];
    for (let i = 0; i < 7; i += 1) {
      const y = ((crumbs * 4 + i * 23) % 70);
      ctx.fillStyle = i % 2 ? PALETTE.holly : PALETTE.sugar;
      ctx.fillRect(winnerX - 24 + ((i * 11) % 48), base - heights[1] - 80 + y, 4, 3);
    }
  }
}

function prefersReduced() {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
