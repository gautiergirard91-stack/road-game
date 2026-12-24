// v1.3.106 : décor procédural enrichi, déterministe, pools pré-alloués (zéro churn GC).
// L’asphalte et les lignes de jugement restent dessinés APRÈS, donc lisibles.

import { THEMES } from './data.js';

const POOL = 28;
const AMBIENT = 36;
const BILLBOARDS = ['ROADTAP.UK', 'ZÉRO PUB', '91'];

function hash32(n) {
  let x = (n | 0) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

function rnd(seed) {
  return (hash32(seed) % 10000) / 10000;
}

function finite(n, fallback = 0) {
  return Number.isFinite(n) ? n : fallback;
}

function themeOf(game) {
  return (game && game.theme) || THEMES.autoroute;
}

function kindsFor(theme) {
  const id = theme.id;
  const sc = theme.scenery;
  if (sc === 'none') return ['none'];
  if (id === 'ete') return ['palm', 'rock', 'umbrella', 'lamp', 'sign'];
  if (sc === 'trees') return ['tree', 'bush', 'rock', 'sign', 'lamp', 'km'];
  if (sc === 'pines') return ['pine', 'rock', 'snowbank', 'lamp', 'sign'];
  if (sc === 'cacti') return ['cactus', 'rock', 'bush', 'sign', 'lamp'];
  if (sc === 'buildings') return ['building', 'lamp', 'fence', 'tree', 'sign'];
  if (sc === 'citynight') return ['citynight', 'lamp', 'neon', 'sign'];
  return ['tree', 'lamp'];
}

export function makeSceneryItem(game, anywhere, slot = 0) {
  const theme = themeOf(game);
  const w = finite(game.w, 390);
  const h = finite(game.h, 844);
  const roadW = finite(game.roadW, 280);
  const seed = hash32((game.level && game.level.id) * 997 + slot * 131 + Math.floor(finite(game.distance) / 80));
  const side = rnd(seed) < 0.5 ? -1 : 1;
  const shoulderW = Math.max(22, (w - roadW) / 2);
  const kinds = kindsFor(theme);
  const kind = kinds[Math.floor(rnd(seed + 3) * kinds.length)] || theme.scenery;
  const layer = rnd(seed + 7) < 0.35 ? 0 : 1; // 0 = loin, 1 = proche
  const dist = anywhere ? rnd(seed + 11) * (h + 220) : -rnd(seed + 13) * 140;
  const inset = 10 + rnd(seed + 17) * Math.max(8, shoulderW - 16);
  const fit = Math.max(0.62, Math.min(1.05, (shoulderW + 8) / 48));
  return {
    side,
    x: side * (roadW / 2 + inset),
    dist,
    size: ((layer ? 0.72 : 0.5) + rnd(seed + 19) * 0.35) * fit,
    hue: rnd(seed + 23),
    kind,
    layer,
    variant: Math.floor(rnd(seed + 29) * 4),
  };
}

export function initScenery(game) {
  game.scenery = [];
  for (let i = 0; i < POOL; i++) game.scenery.push(makeSceneryItem(game, true, i));
  game.ambient = [];
  for (let i = 0; i < AMBIENT; i++) {
    game.ambient.push({
      x: rnd(i * 17 + 3),
      y: rnd(i * 29 + 5),
      s: 0.4 + rnd(i * 11) * 0.8,
      p: rnd(i * 41),
      k: i % 5,
    });
  }
  game.railOff = 0;
}

export function recycleScenery(game) {
  const h = finite(game.h, 844);
  const range = h + 240;
  const dist = finite(game.distance);
  if (!Array.isArray(game.scenery)) initScenery(game);
  for (let i = 0; i < game.scenery.length; i++) {
    const s = game.scenery[i];
    if (s.dist + dist > h + 140) {
      const next = makeSceneryItem(game, false, i + Math.floor(dist / 90));
      next.dist -= range;
      game.scenery[i] = next;
    }
  }
}

function drawShadow(ctx, k) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(3 * k, 4 * k, 14 * k, 5 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, s, night) {
  const k = s.size;
  drawShadow(ctx, k);
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(-4 * k, -10 * k, 8 * k, 22 * k);
  ctx.fillStyle = night ? '#1d4a30' : s.hue > 0.5 ? '#2e7d43' : '#3f9e4d';
  ctx.beginPath();
  ctx.arc(0, -18 * k, 16 * k, 0, Math.PI * 2);
  ctx.arc(-9 * k, -10 * k, 11 * k, 0, Math.PI * 2);
  ctx.arc(9 * k, -10 * k, 11 * k, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, s, night) {
  const k = s.size * 0.8;
  drawShadow(ctx, k);
  ctx.fillStyle = night ? '#1a3d28' : '#3d8f4a';
  ctx.beginPath();
  ctx.arc(0, -6 * k, 12 * k, 0, Math.PI * 2);
  ctx.arc(-8 * k, -2 * k, 8 * k, 0, Math.PI * 2);
  ctx.arc(8 * k, -2 * k, 8 * k, 0, Math.PI * 2);
  ctx.fill();
}

function drawPine(ctx, s, snowy) {
  const k = s.size;
  drawShadow(ctx, k);
  ctx.fillStyle = '#2c5e3f';
  for (let i = 0; i < 3; i++) {
    const ty = -i * 16 * k;
    const tw = (34 - i * 8) * k;
    ctx.beginPath();
    ctx.moveTo(-tw / 2, ty);
    ctx.lineTo(0, ty - 22 * k);
    ctx.lineTo(tw / 2, ty);
    ctx.closePath();
    ctx.fill();
  }
  if (snowy) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-8 * k, -46 * k);
    ctx.lineTo(0, -62 * k);
    ctx.lineTo(8 * k, -46 * k);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPalm(ctx, s) {
  const k = s.size;
  drawShadow(ctx, k);
  ctx.strokeStyle = '#8a5a32';
  ctx.lineWidth = 4 * k;
  ctx.beginPath();
  ctx.moveTo(0, 8 * k);
  ctx.quadraticCurveTo(4 * k, -18 * k, 0, -36 * k);
  ctx.stroke();
  ctx.fillStyle = '#2f9e57';
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.45;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 12 * k, -36 * k + Math.sin(a) * 8 * k, 12 * k, 4 * k, a, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCactus(ctx, s) {
  const k = s.size;
  drawShadow(ctx, k);
  ctx.fillStyle = '#3e7d4e';
  roundRect(ctx, -6 * k, -34 * k, 12 * k, 34 * k, 6 * k);
  ctx.fill();
  roundRect(ctx, -16 * k, -26 * k, 8 * k, 12 * k, 4 * k);
  ctx.fill();
  roundRect(ctx, 8 * k, -30 * k, 8 * k, 14 * k, 4 * k);
  ctx.fill();
  ctx.fillStyle = '#e3c188';
  ctx.beginPath();
  ctx.arc(0, 0, 14 * k, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(ctx, s, tint) {
  const k = s.size;
  drawShadow(ctx, k);
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(-12 * k, 4 * k);
  ctx.lineTo(-8 * k, -10 * k);
  ctx.lineTo(2 * k, -14 * k);
  ctx.lineTo(12 * k, -4 * k);
  ctx.lineTo(8 * k, 6 * k);
  ctx.closePath();
  ctx.fill();
}

function drawBuilding(ctx, s, night, neon) {
  const k = s.size;
  const bw = 46 * k;
  const bh = (70 + s.hue * 60) * k;
  drawShadow(ctx, k);
  ctx.fillStyle = night ? (neon ? '#1a0d33' : '#0c0f22') : s.hue > 0.5 ? '#9aa1ad' : '#b0a48f';
  ctx.fillRect(-bw / 2, -bh, bw, bh);
  ctx.fillStyle = night ? '#151a30' : '#8b8174';
  ctx.beginPath();
  ctx.moveTo(-bw / 2 - 3 * k, -bh);
  ctx.lineTo(0, -bh - 12 * k);
  ctx.lineTo(bw / 2 + 3 * k, -bh);
  ctx.closePath();
  ctx.fill();
  const cols = 4;
  const rows = Math.max(1, Math.floor(bh / 18));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = night ? ((r * 7 + c * 13 + Math.floor(s.hue * 100)) % 5) < 2 : false;
      ctx.fillStyle = night ? (lit ? (neon ? '#ff4fd8' : '#ffd76b') : '#1a2038') : '#5d6472';
      ctx.fillRect(-bw / 2 + 5 + c * ((bw - 10) / cols), -bh + 6 + r * 18, (bw - 14) / cols, 10);
    }
  }
}

function lampHalo(ctx, game, k, theme) {
  const factory = () => {
    const g = ctx.createRadialGradient(12 * k, -45 * k, 2, 12 * k, -45 * k, 28 * k);
    g.addColorStop(0, theme.id === 'neon' ? 'rgba(255,80,220,0.55)' : 'rgba(255,230,150,0.8)');
    g.addColorStop(1, 'rgba(255,230,150,0)');
    return g;
  };
  if (game && game.gradCache) {
    const key = `lamp:${theme.id || ''}:${Math.round(k * 20)}`;
    return game.gradCache.get(key, factory);
  }
  return factory();
}

function drawLamp(ctx, s, theme, game) {
  const k = s.size;
  ctx.fillStyle = '#2b2f3a';
  ctx.fillRect(-2.5 * k, -46 * k, 5 * k, 46 * k);
  ctx.fillRect(-2.5 * k, -48 * k, 15 * k, 4 * k);
  if (theme.night) {
    ctx.fillStyle = lampHalo(ctx, game, k, theme);
    ctx.beginPath();
    ctx.arc(12 * k, -45 * k, 28 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme.id === 'neon' ? 'rgba(84,240,255,0.18)' : 'rgba(255,230,150,0.16)';
    ctx.beginPath();
    ctx.ellipse(10 * k, 6 * k, 22 * k, 8 * k, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = theme.night ? '#ffe696' : '#cfd4dd';
  ctx.beginPath();
  ctx.arc(12 * k, -45 * k, 4.5 * k, 0, Math.PI * 2);
  ctx.fill();
}

function drawSign(ctx, s) {
  const k = s.size;
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(-2 * k, -28 * k, 4 * k, 28 * k);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(-14 * k, -40 * k, 28 * k, 14 * k);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-10 * k, -36 * k, 20 * k, 3 * k);
}

function drawKm(ctx, s, distance) {
  const k = s.size;
  const km = Math.max(1, Math.floor(finite(distance) / 900) + 1);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(-8 * k, -22 * k, 16 * k, 18 * k);
  ctx.fillStyle = '#111827';
  ctx.font = `${Math.max(8, 9 * k)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(String(km), 0, -10 * k);
}

function drawFence(ctx, s) {
  const k = s.size;
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18 * k, -4 * k);
  ctx.lineTo(18 * k, -4 * k);
  ctx.moveTo(-18 * k, -12 * k);
  ctx.lineTo(18 * k, -12 * k);
  ctx.stroke();
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(-18 * k, -16 * k, 3 * k, 16 * k);
  ctx.fillRect(15 * k, -16 * k, 3 * k, 16 * k);
}

function drawSnowbank(ctx, s) {
  const k = s.size;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18 * k, 7 * k, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawUmbrella(ctx, s) {
  const k = s.size;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(0, -16 * k, 14 * k, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-1.5 * k, -16 * k, 3 * k, 18 * k);
}

function drawNeonSign(ctx, s) {
  const k = s.size;
  ctx.fillStyle = '#111827';
  ctx.fillRect(-16 * k, -36 * k, 32 * k, 18 * k);
  ctx.strokeStyle = s.hue > 0.5 ? '#ff4fd8' : '#54f0ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(-16 * k, -36 * k, 32 * k, 18 * k);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawSceneryItem(game, s, x, y) {
  const ctx = game.ctx;
  const theme = themeOf(game);
  if (!ctx || !s || theme.scenery === 'none') return;
  const px = finite(x);
  const py = finite(y);
  ctx.save();
  ctx.translate(px, py);
  const kind = s.kind;
  if (kind === 'lamp') drawLamp(ctx, s, theme, game);
  else if (kind === 'tree' || kind === 'trees') drawTree(ctx, s, theme.night);
  else if (kind === 'bush') drawBush(ctx, s, theme.night);
  else if (kind === 'pine' || kind === 'pines') drawPine(ctx, s, theme.id === 'neige' || theme.id === 'noel');
  else if (kind === 'palm') drawPalm(ctx, s);
  else if (kind === 'cactus' || kind === 'cacti') drawCactus(ctx, s);
  else if (kind === 'rock') drawRock(ctx, s, theme.id === 'desert' ? '#c4a574' : theme.id === 'neige' ? '#dbe4ee' : '#8b8680');
  else if (kind === 'building' || kind === 'buildings') drawBuilding(ctx, s, false, false);
  else if (kind === 'citynight') drawBuilding(ctx, s, true, theme.id === 'neon');
  else if (kind === 'sign') drawSign(ctx, s);
  else if (kind === 'km') drawKm(ctx, s, game.distance);
  else if (kind === 'fence') drawFence(ctx, s);
  else if (kind === 'snowbank') drawSnowbank(ctx, s);
  else if (kind === 'umbrella') drawUmbrella(ctx, s);
  else if (kind === 'neon') drawNeonSign(ctx, s);
  ctx.restore();
}

function drawHorizon(game) {
  const { ctx, w, h, theme } = game;
  if (theme.scenery === 'none') return;
  ctx.fillStyle = theme.night ? 'rgba(8,12,28,0.35)' : 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.18);
  for (let x = 0; x <= w; x += 40) {
    const y = h * 0.16 + Math.sin((x + finite(game.distance) * 0.02) * 0.02) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
}

export function drawRails(game) {
  const { ctx, theme, roadX, roadW, h } = game;
  if (!ctx || theme.scenery === 'none') return;
  const dist = finite(game.distance);
  const period = 28;
  const off = dist % period;
  ctx.fillStyle = theme.night ? 'rgba(180,190,210,0.35)' : 'rgba(90,96,110,0.45)';
  for (let y = -period + off; y < h + period; y += period) {
    ctx.fillRect(roadX - 8, y, 3, 12);
    ctx.fillRect(roadX + roadW + 5, y, 3, 12);
  }
  if (theme.id === 'ville' || theme.id === 'nuit' || theme.id === 'neon' || theme.id === 'halloween' || theme.id === 'ete') {
    ctx.fillStyle = theme.night ? '#2a3148' : theme.id === 'ete' ? '#e8d39a' : '#c5c9d1';
    ctx.fillRect(roadX - 12, 0, 6, h);
    ctx.fillRect(roadX + roadW + 6, 0, 6, h);
  }
}

export function updateAmbient(game, dt) {
  if (!Array.isArray(game.ambient)) initScenery(game);
  const t = finite(game.time);
  const reduce = game.access && game.access.reduceAnims;
  if (reduce) return;
  for (let i = 0; i < game.ambient.length; i++) {
    const p = game.ambient[i];
    p.y += (0.04 + p.s * 0.05) * finite(dt, 0.016);
    p.x += Math.sin(t * 0.7 + p.p * 6) * 0.01 * finite(dt, 0.016) * 8;
    if (p.y > 1.05) {
      p.y = -0.05;
      p.x = (p.x + 0.37) % 1;
    }
  }
}

function sideX(game, nx) {
  const roadX = finite(game.roadX);
  const roadW = finite(game.roadW, 280);
  const w = finite(game.w, 390);
  if (nx < 0.5) return 8 + nx * 2 * Math.max(8, roadX - 16);
  return roadX + roadW + 8 + (nx - 0.5) * 2 * Math.max(8, w - roadX - roadW - 16);
}

export function drawAmbient(game) {
  const { ctx, theme, h } = game;
  if (!ctx || theme.scenery === 'none' || (game.access && game.access.reduceAnims)) return;
  const particles = game.ambient || [];
  const id = theme.id;
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    const x = sideX(game, p.x);
    const y = p.y * finite(h, 844);
    if (id === 'neige' || id === 'noel') {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(x, y, 1.4 + p.s, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'desert') {
      ctx.fillStyle = 'rgba(210,160,80,0.28)';
      ctx.fillRect(x, y, 2 + p.s * 2, 1.2);
    } else if (id === 'nuit' || id === 'neon' || id === 'halloween') {
      ctx.fillStyle = id === 'neon' ? 'rgba(255,80,220,0.55)' : 'rgba(180,210,255,0.45)';
      ctx.beginPath();
      ctx.arc(x, y * 0.55, 1.1 + p.s * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'ete') {
      if (p.k === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(x, finite(game.h) * 0.9, 10 + p.s * 8, Math.PI, 0);
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath();
        ctx.ellipse(x, y * 0.3, 5, 2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = id === 'sunset' ? 'rgba(255,180,120,0.35)' : 'rgba(90,140,70,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, 3, 1.5, p.p, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function easterWindow(distance, start, len) {
  const d = finite(distance);
  return d >= start && d <= start + len;
}

export function activeEasterEggs(game) {
  const theme = themeOf(game);
  const d = finite(game.distance);
  const eggs = [];
  if (theme.scenery === 'none') return eggs;
  if ((theme.id === 'nuit' || theme.id === 'neon' || theme.id === 'halloween' || theme.night) && easterWindow(d, 1600, 900)) eggs.push('ufo');
  if ((theme.id === 'nuit' || theme.id === 'neon') && easterWindow(d, 3200, 500)) eggs.push('star');
  if ((theme.id === 'neige' || theme.id === 'noel') && easterWindow(d, 900, 700)) eggs.push('snowman');
  if (theme.id === 'ete' && easterWindow(d, 700, 800)) eggs.push(d > 1100 ? 'duck' : 'crab');
  if (easterWindow(d, 2100, 600)) eggs.push('billboard');
  if ((theme.id === 'desert' || theme.id === 'sunset' || theme.id === 'autoroute') && easterWindow(d, 4000, 800)) eggs.push('rocket');
  if ((theme.id === 'autoroute' || theme.id === 'ville' || theme.id === 'sunset') && easterWindow(d, 500, 500)) eggs.push('cat');
  return eggs;
}

export function drawEasterEggs(game) {
  const { ctx, w, h, roadX, roadW } = game;
  if (!ctx) return;
  const eggs = activeEasterEggs(game);
  const t = finite(game.time);
  for (const egg of eggs) {
    if (egg === 'ufo') {
      const x = ((t * 40) % (w + 80)) - 40;
      const y = 48 + Math.sin(t * 2) * 6;
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.ellipse(x, y, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.ellipse(x, y - 5, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (egg === 'star') {
      const x = w * 0.2 + ((t * 90) % (w * 0.6));
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.moveTo(x, 36);
      ctx.lineTo(x + 28, 48);
      ctx.stroke();
    } else if (egg === 'snowman') {
      const x = roadX - 28;
      const y = h * 0.42;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(x, y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 14, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect(x - 3, y - 16, 2, 2);
      ctx.fillRect(x + 2, y - 16, 2, 2);
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(x + 7, y - 14);
      ctx.lineTo(x + 14, y - 20 - Math.sin(t * 6) * 3);
      ctx.stroke();
    } else if (egg === 'crab' || egg === 'duck') {
      const x = roadX + roadW + 22;
      const y = h * 0.62;
      ctx.fillStyle = egg === 'crab' ? '#ef4444' : '#facc15';
      ctx.beginPath();
      ctx.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (egg === 'billboard') {
      const x = roadX - 8;
      const y = h * 0.28;
      const label = BILLBOARDS[Math.floor(finite(game.distance) / 200) % BILLBOARDS.length];
      ctx.fillStyle = '#111827';
      ctx.fillRect(x - 46, y - 18, 52, 22);
      ctx.fillStyle = '#fde68a';
      ctx.font = '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x - 20, y - 4);
    } else if (egg === 'rocket') {
      const y = 70 - ((finite(game.distance) - 4000) * 0.04);
      ctx.fillStyle = '#e5e7eb';
      ctx.fillRect(w * 0.78, y, 6, 16);
      ctx.fillStyle = 'rgba(251,146,60,0.7)';
      ctx.fillRect(w * 0.785, y + 16, 4, 18);
    } else if (egg === 'cat') {
      const x = roadX + roadW + 20;
      const y = h * 0.5;
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.ellipse(x, y, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 4);
      ctx.lineTo(x - 7, y - 10);
      ctx.lineTo(x - 1, y - 5);
      ctx.fill();
    }
  }
}

function drawRepeatingFacades(game) {
  const { ctx, w, h, roadX, roadW, theme } = game;
  if (!ctx || !theme) return;
  const dist = finite(game.distance);
  const city = theme.scenery === 'buildings' || theme.scenery === 'citynight' || theme.id === 'ete';
  const trees = theme.scenery === 'trees' || theme.scenery === 'pines' || theme.scenery === 'palms' || theme.id === 'ete';
  const desert = theme.scenery === 'cacti';
  if (!city && !trees && !desert) return;
  const period = city ? 78 : 64;
  const off = dist % period;
  for (let y = -period + off; y < h + period; y += period) {
    const seed = hash32(Math.floor((dist + y) / period) * 19 + (theme.id || '').length);
    if (city) {
      const bh = 54 + (seed % 36);
      const bw = Math.max(18, Math.min(roadX - 8, 34));
      for (const side of [-1, 1]) {
        const x = side < 0 ? 4 : roadX + roadW + 6;
        ctx.fillStyle = theme.night ? (theme.id === 'neon' ? '#1a0d33' : '#0c0f22') : (seed % 2 ? '#9aa1ad' : '#b0a48f');
        ctx.fillRect(x, y - bh, bw, bh);
        ctx.fillStyle = theme.night ? '#151a30' : '#8b8174';
        ctx.fillRect(x - 1, y - bh - 6, bw + 2, 6);
        const cols = 2;
        const rows = Math.max(2, Math.floor(bh / 16));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const lit = theme.night && ((r * 5 + c * 9 + seed) % 4) < 2;
            ctx.fillStyle = theme.night ? (lit ? (theme.id === 'neon' ? '#ff4fd8' : '#ffd76b') : '#1a2038') : '#5d6472';
            ctx.fillRect(x + 4 + c * 12, y - bh + 8 + r * 16, 8, 8);
          }
        }
      }
    } else if (trees) {
      for (const side of [-1, 1]) {
        const x = side < 0 ? roadX * 0.45 : roadX + roadW + (w - roadX - roadW) * 0.55;
        const s = { size: 0.72, hue: (seed % 100) / 100, kind: theme.scenery };
        drawSceneryItem(game, s, x, y);
      }
    } else if (desert) {
      for (const side of [-1, 1]) {
        const x = side < 0 ? roadX * 0.5 : roadX + roadW + (w - roadX - roadW) * 0.5;
        drawSceneryItem(game, { size: 0.7, hue: 0.4, kind: seed % 2 ? 'cactus' : 'rock' }, x, y);
      }
    }
  }
}

export function drawEnrichedBackground(game) {
  const { ctx, w, h } = game;
  const theme = themeOf(game);
  if (!ctx) return;
  drawHorizon(game);
  if (theme.scenery === 'none') return;
  drawRepeatingFacades(game);
  const scenery = game.scenery || [];
  const dist = finite(game.distance);
  for (let i = 0; i < scenery.length; i++) {
    const s = scenery[i];
    const y = finite(s.dist) + dist;
    if (y < -180 || y > h + 180) continue;
    drawSceneryItem(game, s, w / 2 + finite(s.x), y);
  }
  drawAmbient(game);
  drawEasterEggs(game);
}

export function scenerySnapshotFinite(game) {
  const nums = [game.w, game.h, game.roadX, game.roadW, game.distance, game.time];
  if (nums.some((n) => !Number.isFinite(n))) return false;
  for (const s of game.scenery || []) {
    if (![s.x, s.dist, s.size, s.hue].every(Number.isFinite)) return false;
  }
  for (const p of game.ambient || []) {
    if (![p.x, p.y, p.s, p.p].every(Number.isFinite)) return false;
  }
  return true;
}
