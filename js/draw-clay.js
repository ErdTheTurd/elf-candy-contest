/** Clay primitives: lumpy silhouettes, a fingerprint stamp, a hard highlight. */

let stamp = null;
let reduce = false;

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

function ridgeStamp() {
  if (stamp) return stamp;
  const canvas = document.createElement('canvas');
  canvas.width = 180;
  canvas.height = 180;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = '#2A1814';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  for (let i = 0; i < 12; i += 1) {
    ctx.beginPath();
    ctx.arc(76, 68, 8 + i * 5.4, 0.15, 2.55);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    ctx.beginPath();
    ctx.arc(118, 124, 5 + i * 4.6, 2.1, 4.5);
    ctx.stroke();
  }
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(48, 40);
  ctx.lineTo(62, 46);
  ctx.moveTo(96, 88);
  ctx.lineTo(112, 92);
  ctx.stroke();
  stamp = canvas;
  return stamp;
}

export function traceOval(ctx, x, y, rx, ry, seed, lump = 0.06) {
  const steps = 26;
  const s = seed || 1;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const a = (i / steps) * Math.PI * 2;
    const wob = 1
      + Math.sin(a * 3 + s * 0.17) * lump
      + Math.sin(a * 7 + s * 0.05) * lump * 0.45;
    const px = x + Math.cos(a) * rx * wob;
    const py = y + Math.sin(a) * ry * wob;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function paintOval(ctx, x, y, rx, ry, color, shade, seed, opts = {}) {
  if (!(rx > 0.4 && ry > 0.4)) return;
  const lump = opts.lump ?? 0.06;
  const shadow = opts.shadow ?? true;
  const grain = opts.grain ?? rx > 7;
  const highlight = opts.highlight ?? true;
  ctx.save();
  if (shadow && rx > 5) {
    traceOval(ctx, x + Math.max(1, rx * 0.08), y + Math.max(1, ry * 0.1), rx, ry, seed, lump);
    ctx.fillStyle = shade;
    ctx.fill();
  }
  traceOval(ctx, x, y, rx, ry, seed, lump);
  ctx.fillStyle = color;
  ctx.fill();
  if (grain || highlight) {
    ctx.clip();
    if (grain) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.32;
      ctx.drawImage(ridgeStamp(), x - rx, y - ry, rx * 2, ry * 2);
      ctx.restore();
    }
    if (highlight) {
      ctx.fillStyle = 'rgba(247, 241, 228, 0.45)';
      traceOval(
        ctx,
        x - rx * 0.28,
        y - ry * 0.32,
        Math.max(1.4, rx * 0.33),
        Math.max(1.4, ry * 0.22),
        (seed || 1) + 2,
        0.1,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

export function paintCustom(ctx, trace, box, color, shade, seed, opts = {}) {
  ctx.save();
  ctx.translate(box.sx ?? 2, box.sy ?? 2.5);
  trace(ctx);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.restore();

  ctx.save();
  trace(ctx);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  if (opts.grain !== false) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = 0.3;
    ctx.drawImage(ridgeStamp(), box.x - box.rx, box.y - box.ry, box.rx * 2, box.ry * 2);
    ctx.restore();
  }
  if (opts.highlight !== false) {
    ctx.fillStyle = 'rgba(247, 241, 228, 0.38)';
    traceOval(ctx, box.x - box.rx * 0.22, box.y - box.ry * 0.28, box.rx * 0.28, box.ry * 0.18, seed + 1, 0.1);
    ctx.fill();
  }
  ctx.restore();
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
