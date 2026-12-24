// v1.3.117 : carte de score PNG 1080×1350 (canvas hors écran, zéro dépendance).
import { findSkin } from './data.js';

export const SHARE_CARD_W = 1080;
export const SHARE_CARD_H = 1350;

export function shareCardFilename(levelName) {
  const raw = String(levelName || 'run')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `roadtap-score-${raw || 'run'}.png`;
}

function n(v, d = 0) {
  const x = Number(v);
  return Number.isFinite(x) ? x : d;
}

function skinOf(data) {
  if (data && data.skin && typeof data.skin === 'object') return data.skin;
  const id = (data && (data.carId || data.skinId)) || 'default';
  return findSkin(id) || { id: 'default', name: 'Berline grise', color: '#9aa3b2', model: 'berline' };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCar(ctx, cx, cy, skin) {
  const color = (skin && skin.color) || '#9aa3b2';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1.15, 1.15);
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 92, 86, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#151821';
  roundRect(ctx, -70, -78, 24, 40, 7);
  ctx.fill();
  roundRect(ctx, 46, -78, 24, 40, 7);
  ctx.fill();
  roundRect(ctx, -70, 42, 24, 40, 7);
  ctx.fill();
  roundRect(ctx, 46, 42, 24, 40, 7);
  ctx.fill();
  ctx.fillStyle = '#2a2f3c';
  roundRect(ctx, -66, -74, 16, 32, 5);
  ctx.fill();
  roundRect(ctx, 50, -74, 16, 32, 5);
  ctx.fill();
  roundRect(ctx, -66, 46, 16, 32, 5);
  ctx.fill();
  roundRect(ctx, 50, 46, 16, 32, 5);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, -52, -108, 104, 216, 30);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, -40, -96, 80, 18, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(12,18,36,0.72)';
  roundRect(ctx, -34, -72, 68, 58, 14);
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 220, 255, 0.28)';
  roundRect(ctx, -28, -66, 56, 22, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(ctx, -32, 8, 64, 62, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 80, 80, 0.85)';
  roundRect(ctx, -40, 92, 22, 8, 3);
  ctx.fill();
  roundRect(ctx, 18, 92, 22, 8, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 244, 200, 0.9)';
  roundRect(ctx, -38, -104, 20, 8, 3);
  ctx.fill();
  roundRect(ctx, 18, -104, 20, 8, 3);
  ctx.fill();
  ctx.restore();
}

export function defaultCreateCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') {
    try {
      return new OffscreenCanvas(w, h);
    } catch { /* repli DOM */ }
  }
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

export function renderShareCard(canvas, data = {}) {
  if (!canvas || typeof canvas.getContext !== 'function') return null;
  const w = SHARE_CARD_W;
  const h = SHARE_CARD_H;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const skin = skinOf(data);
  const accent = skin.color || '#ffd54a';
  const pseudo = String(data.pseudo || data.playerName || 'Pilote');
  const levelName = String(data.levelName || 'Niveau');
  const modeName = String(data.modeName || '');
  const score = Math.max(0, Math.floor(n(data.score)));
  const avgMs = data.avgMs == null || data.avgMs === '' ? null : Math.round(n(data.avgMs));
  const perfectPct = Math.max(0, Math.min(100, Math.round(n(data.perfectPct, 0))));
  const combo = Math.max(0, Math.floor(n(data.comboMax || data.bestCombo)));
  const fever = !!data.fever;
  const badge = data.badge ? String(data.badge) : '';

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1b2450');
  bg.addColorStop(0.45, '#0d1226');
  bg.addColorStop(1, '#090d1c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.18;
  ctx.beginPath();
  ctx.arc(w * 0.82, 120, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#ffd54a';
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ROAD TAP RACER', w / 2, 92);
  ctx.fillStyle = '#9aa6cc';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('roadtap.uk', w / 2, 132);

  if (badge) {
    ctx.fillStyle = 'rgba(255, 213, 74, 0.16)';
    roundRect(ctx, w / 2 - 220, 158, 440, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.fillText(badge, w / 2, 196);
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px system-ui, sans-serif';
  ctx.fillText(pseudo.slice(0, 22), w / 2, badge ? 280 : 250);
  ctx.fillStyle = '#c5d0f0';
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillText(`${levelName}${modeName ? `  ·  ${modeName}` : ''}`, w / 2, badge ? 328 : 298);

  drawCar(ctx, w / 2, 520, skin);

  ctx.fillStyle = '#9aa6cc';
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText('SCORE', w / 2, 700);
  ctx.fillStyle = '#ffd54a';
  ctx.font = '800 120px system-ui, sans-serif';
  ctx.fillText(String(score), w / 2, 820);

  const stats = [
    { label: 'Réaction', value: avgMs == null ? '—' : `${avgMs} ms` },
    { label: '% Parfaits', value: `${perfectPct} %` },
    { label: 'Combo max', value: `×${combo}` },
    { label: 'Fever', value: fever ? 'OUI' : '—' },
  ];
  const boxW = 220;
  const gap = 18;
  const totalW = stats.length * boxW + (stats.length - 1) * gap;
  let x0 = (w - totalW) / 2;
  for (const st of stats) {
    ctx.fillStyle = '#10173a';
    roundRect(ctx, x0, 880, boxW, 150, 22);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 36px system-ui, sans-serif';
    ctx.fillText(st.value, x0 + boxW / 2, 950);
    ctx.fillStyle = '#9aa6cc';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText(st.label, x0 + boxW / 2, 992);
    x0 += boxW + gap;
  }

  ctx.fillStyle = '#dfe6ff';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('Touche quand les roues atteignent la ligne', w / 2, 1120);
  ctx.fillStyle = accent;
  ctx.font = '800 28px system-ui, sans-serif';
  ctx.fillText(skin.name || 'Voiture', w / 2, 1170);
  ctx.fillStyle = '#9aa6cc';
  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillText('Défie-moi sur roadtap.uk', w / 2, 1268);
  return canvas;
}

export function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    if (!canvas) {
      reject(new Error('canvas'));
      return;
    }
    if (typeof canvas.convertToBlob === 'function') {
      canvas.convertToBlob({ type: 'image/png' }).then(resolve, reject);
      return;
    }
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('toBlob'));
      }, 'image/png');
      return;
    }
    reject(new Error('png'));
  });
}

export async function renderShareCardBlob(data, opts = {}) {
  const create = opts.createCanvas || defaultCreateCanvas;
  const canvas = opts.canvas || create(SHARE_CARD_W, SHARE_CARD_H);
  renderShareCard(canvas, data);
  const blob = await canvasToPngBlob(canvas);
  return { canvas, blob, filename: shareCardFilename(data && data.levelName) };
}

function fileFromBlob(blob, filename) {
  try {
    return new File([blob], filename, { type: 'image/png' });
  } catch {
    blob.name = filename;
    return blob;
  }
}

function triggerDownload(blob, filename, doc) {
  const documentRef = doc || (typeof document !== 'undefined' ? document : null);
  if (!documentRef || typeof URL === 'undefined' || !URL.createObjectURL) return false;
  const url = URL.createObjectURL(blob);
  const a = documentRef.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  documentRef.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

export async function shareScoreCard(opts = {}) {
  const data = opts.data || {};
  const nav = opts.navigator || (typeof navigator !== 'undefined' ? navigator : {});
  const clip = opts.clipboard || (nav && nav.clipboard) || (typeof navigator !== 'undefined' ? navigator.clipboard : null);
  const toastFn = typeof opts.toast === 'function' ? opts.toast : () => {};
  const filename = shareCardFilename(data.levelName);
  const title = opts.title || 'Road Tap Racer';
  const text = opts.text || `🏁 ${data.score || 0} pts sur ${data.levelName || 'Road Tap'} — roadtap.uk`;
  const url = opts.url || 'https://roadtap.uk';

  const { blob } = await renderShareCardBlob(data, opts);
  const file = fileFromBlob(blob, filename);

  const payload = { files: [file], title, text, url };
  let canFiles = false;
  try {
    canFiles = !!(nav && typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] }));
  } catch {
    canFiles = false;
  }
  if (canFiles) {
    try {
      await nav.share(payload);
      return { ok: true, mode: 'share-files', filename, blob };
    } catch (err) {
      if (err && err.name === 'AbortError') return { ok: false, mode: 'abort', filename, blob };
    }
  }

  if (typeof opts.download === 'function') opts.download(blob, filename);
  else triggerDownload(blob, filename, opts.document);

  let copied = false;
  if (clip && typeof clip.writeText === 'function') {
    try {
      await clip.writeText(url);
      copied = true;
    } catch {
      copied = false;
    }
  }
  toastFn(copied
    ? `📸 Carte téléchargée (${filename}) — lien du défi copié !`
    : `📸 Carte téléchargée (${filename})`);
  return { ok: true, mode: 'download', filename, blob, copied, url };
}
