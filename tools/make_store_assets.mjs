#!/usr/bin/env node
/**
 * Génère le pack visuel Google Play + la fiche FR de Road Tap Racer.
 * Zéro dépendance npm : serveur HTTP local + Chrome headless (CDP).
 *
 *   node tools/make_store_assets.mjs
 *
 * Sorties :
 *   store/icon-512.png
 *   store/feature-graphic-1024x500.png
 *   store/screenshots/01-*.png … 05-*.png
 *   store/screenshots/raw/*.png
 *   store/PLAY_LISTING_FR.md
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const STORE = path.join(ROOT, 'store');
const SHOTS = path.join(STORE, 'screenshots');
const RAW = path.join(SHOTS, 'raw');
const ARTIFACTS = '/opt/cursor/artifacts';

const TITLE = 'Road Tap Racer';
const SHORT_DESC = 'Tape quand les roues touchent la ligne ! 15 niveaux, hors ligne, sans pub.';
const TAGLINE = 'Arcade de rythme • Sans pub';

const SHOT_SPECS = [
  { file: '01-gameplay-autoroute.png', raw: '01-gameplay-autoroute.png', headline: 'Tape au bon moment', framed: true },
  { file: '02-gameplay-ville.png', raw: '02-gameplay-ville.png', headline: 'La ville et ses piétons', framed: true },
  { file: '03-niveaux-survie.png', raw: '03-niveaux-survie.png', headline: '3 niveaux de difficulté', framed: false },
  { file: '04-boutique-garage.png', raw: '04-boutique-garage.png', headline: '29 voitures à collectionner', framed: false },
  { file: '05-defis-classement.png', raw: '05-defis-classement.png', headline: 'Défis et classement', framed: true },
];

function mime(file) {
  const ext = path.extname(file).toLowerCase();
  return {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8',
    '.md': 'text/markdown; charset=utf-8',
  }[ext] || 'application/octet-stream';
}

function pngSize(buf) {
  if (buf.length < 24 || buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('PNG invalide');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function assertPng(file, w, h, maxBytes = 1024 * 1024) {
  const buf = fs.readFileSync(file);
  const size = pngSize(buf);
  if (size.w !== w || size.h !== h) {
    throw new Error(`${path.relative(ROOT, file)} : ${size.w}x${size.h}, attendu ${w}x${h}`);
  }
  if (buf.length > maxBytes) {
    throw new Error(`${path.relative(ROOT, file)} : ${buf.length} octets > ${maxBytes}`);
  }
  return { ...size, bytes: buf.length };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const c of candidates) {
    if (c.includes('/') && fs.existsSync(c)) return c;
    if (!c.includes('/')) return c;
  }
  throw new Error('Chrome/Chromium introuvable');
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.normalize(path.join(ROOT, rel));
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': mime(file), 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port, origin: `http://127.0.0.1:${port}` });
    });
  });
}

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 0;
    this.pending = new Map();
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message || 'CDP error'} (${msg.error.code})`));
        else resolve(msg.result || {});
      }
    });
  }

  send(method, params = {}) {
    const id = ++this.nextId;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP timeout: ${method}`));
        }
      }, 30000);
    });
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      const text = result.exceptionDetails.exception?.description || result.exceptionDetails.text;
      throw new Error(`evaluate: ${text}`);
    }
    return result.result?.value;
  }

  async screenshot() {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    return Buffer.from(data, 'base64');
  }
}

async function waitForJson(url, tries = 50) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      /* chrome pas encore prêt */
    }
    await sleep(100);
  }
  throw new Error(`Chrome debugging indisponible: ${url}`);
}

async function launchChrome() {
  const chrome = findChrome();
  const debugPort = 9222 + Math.floor(Math.random() * 200);
  const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'rtr-store-chrome-'));
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--mute-audio',
      '--hide-scrollbars',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userData}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );
  const version = await waitForJson(`http://127.0.0.1:${debugPort}/json/version`);
  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve);
    ws.addEventListener('error', reject);
  });
  const browser = new Cdp(ws);
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });

  const page = {
    sessionId,
    send(method, params = {}) {
      const id = ++browser.nextId;
      browser.ws.send(JSON.stringify({ id, method, params, sessionId }));
      return new Promise((resolve, reject) => {
        browser.pending.set(id, { resolve, reject });
        setTimeout(() => {
          if (browser.pending.has(id)) {
            browser.pending.delete(id);
            reject(new Error(`CDP timeout: ${method}`));
          }
        }, 30000);
      });
    },
  };
  page.evaluate = (expression) => Cdp.prototype.evaluate.call(page, expression);
  page.screenshot = () => Cdp.prototype.screenshot.call(page);

  await page.send('Page.enable');
  await page.send('Runtime.enable');
  await page.send('Network.enable');

  return {
    page,
    async close() {
      try { ws.close(); } catch { /* ignore */ }
      child.kill('SIGTERM');
      await sleep(200);
      try { fs.rmSync(userData, { recursive: true, force: true }); } catch { /* ignore */ }
    },
  };
}

async function setViewport(page, width, height, dpr = 1) {
  await page.send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: dpr,
    mobile: dpr > 1,
    screenWidth: width,
    screenHeight: height,
  });
}

async function navigate(page, url) {
  await page.send('Page.navigate', { url });
  for (let i = 0; i < 80; i++) {
    const ready = await page.evaluate('document.readyState');
    if (ready === 'complete') return;
    await sleep(50);
  }
  throw new Error(`navigation trop lente: ${url}`);
}

async function renderHtmlPng(page, html, width, height, outFile) {
  await setViewport(page, width, height, 1);
  const tmp = path.join(STORE, '_render.html');
  fs.writeFileSync(tmp, html);
  const origin = page._origin;
  await navigate(page, origin + '/store/_render.html');
  await page.evaluate('document.fonts.ready');
  await page.evaluate(`
    Promise.all([...document.images].map((img) => img.complete && img.naturalWidth
      ? Promise.resolve()
      : new Promise((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('image: ' + img.src));
        })))
  `);
  await page.evaluate(`
    new Promise((resolve) => {
      const t0 = Date.now();
      const tick = () => {
        if (!document.querySelector('canvas') || document.body.dataset.ready === '1' || Date.now() - t0 > 4000) return resolve(true);
        requestAnimationFrame(tick);
      };
      tick();
    })
  `);
  await sleep(80);
  const buf = await page.screenshot();
  fs.writeFileSync(outFile, buf);
  fs.unlinkSync(tmp);
}

function iconHtml(origin) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:512px;height:512px;overflow:hidden;background:#050814}
  img{display:block;width:512px;height:512px;object-fit:cover}
</style></head>
<body>
  <img src="${origin}/store/sources/icon-photo.jpg" width="512" height="512" alt="">
</body></html>`;
}

function featureHtml(origin) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1024px;height:500px;overflow:hidden;background:#070b14}
  canvas{display:block}
</style></head>
<body>
<canvas id="c" width="1024" height="500"></canvas>
<script>
const c = document.getElementById('c');
const ctx = c.getContext('2d');
const img = new Image();
img.onload = () => {
  ctx.drawImage(img, 0, 0, 1024, 500);
  const veil = ctx.createLinearGradient(0, 0, 520, 0);
  veil.addColorStop(0, 'rgba(4,7,16,0.82)');
  veil.addColorStop(0.55, 'rgba(4,7,16,0.48)');
  veil.addColorStop(1, 'rgba(4,7,16,0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 540, 500);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 68px Inter, "Noto Sans", sans-serif';
  ctx.fillText('ROAD TAP', 56, 148);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('RACER', 56, 224);
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 26px Inter, "Noto Sans", sans-serif';
  ctx.fillText(${JSON.stringify(TAGLINE)}, 58, 318);
  document.body.dataset.ready = '1';
};
img.src = ${JSON.stringify(origin + '/store/sources/banner-photo.jpg')};
</script>
</body></html>`;
}

function tiersHtml(origin) {
  const slices = [
    { img: origin + '/store/screenshots/raw/tier-auto.png', badge: 'Auto école', range: 'Niveaux 1 à 5', mech: 'Tap partout' },
    { img: origin + '/store/screenshots/raw/tier-permis.png', badge: 'Permis A', range: 'Niveaux 6 à 10', mech: 'Doubles lignes AV / AR' },
    { img: origin + '/store/screenshots/raw/tier-pilote.png', badge: 'Pilote', range: 'Niveaux 11 à 15', mech: 'Voies, trafic, dépassements' },
  ];
  const cards = slices.map((s) => `
    <article class="tier">
      <img src="${s.img}" alt="">
      <div class="meta">
        <div class="badge">${s.badge}</div>
        <div class="range">${s.range}</div>
        <div class="mech">${s.mech}</div>
      </div>
    </article>`).join('');
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0d1226;
    font-family:Inter,"Noto Sans",sans-serif;color:#fff}
  .page{width:1080px;height:1920px;box-sizing:border-box;padding:56px 48px 40px;
    background:radial-gradient(ellipse at top,#1b2450 0%,#0d1226 62%);
    display:flex;flex-direction:column;gap:22px}
  h1{margin:0;text-align:center;font-size:58px;line-height:1.1;font-weight:800;
    background:linear-gradient(180deg,#ffd54a,#ff8a3c);-webkit-background-clip:text;
    background-clip:text;color:transparent}
  .sub{margin:0 0 8px;text-align:center;color:#dfe6ff;font-size:26px;font-weight:600}
  .tier{position:relative;flex:1;border-radius:28px;overflow:hidden;border:3px solid #2c3560;
    box-shadow:0 14px 36px rgba(0,0,0,.4);min-height:0}
  .tier img{width:100%;height:100%;object-fit:cover;object-position:center 78%;display:block}
  .meta{position:absolute;left:0;right:0;top:0;padding:20px 28px 36px;
    background:linear-gradient(180deg,rgba(8,12,28,.94),rgba(8,12,28,.55) 62%,rgba(8,12,28,0))}
  .badge{display:inline-block;background:#ffd54a;color:#0d1226;font-weight:800;font-size:28px;
    padding:6px 16px;border-radius:999px}
  .range{margin-top:10px;font-size:30px;font-weight:800;text-shadow:0 2px 8px rgba(0,0,0,.7)}
  .mech{margin-top:4px;font-size:22px;color:#f8fafc;text-shadow:0 2px 8px rgba(0,0,0,.7)}
</style></head>
<body>
  <div class="page">
    <h1>3 niveaux de difficulté</h1>
    <p class="sub">De l'Auto-école au mode Pilote • + Survie ∞</p>
    ${cards}
  </div>
</body></html>`;
}

function mosaicHtml(origin) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0d1226;
    font-family:Inter,"Noto Sans",sans-serif;color:#fff}
  .page{width:1080px;height:1920px;box-sizing:border-box;padding:52px 40px 36px;
    background:radial-gradient(ellipse at top,#1b2450 0%,#0d1226 62%);
    display:flex;flex-direction:column}
  h1{margin:0;text-align:center;font-size:54px;line-height:1.1;font-weight:800;
    background:linear-gradient(180deg,#ffd54a,#ff8a3c);-webkit-background-clip:text;
    background-clip:text;color:transparent}
  .sub{margin:10px 0 28px;text-align:center;color:#dfe6ff;font-size:26px;font-weight:600}
  .grid{flex:1;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);gap:18px}
  .tile{position:relative;border-radius:24px;overflow:hidden;border:3px solid #2c3560;
    box-shadow:0 10px 28px rgba(0,0,0,.38);background:#11182f}
  .tile canvas.bg{position:absolute;inset:0;width:100%;height:100%}
  .tile canvas.car{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%)}
  .name{position:absolute;left:12px;right:12px;bottom:12px;text-align:center;
    background:rgba(8,12,28,.78);border-radius:12px;padding:8px 10px;
    font-size:22px;font-weight:800}
</style></head>
<body>
  <div class="page">
    <h1>29 voitures à collectionner</h1>
    <p class="sub">Débloque tout le garage en jouant</p>
    <div class="grid" id="grid"></div>
  </div>
  <script type="module">
    import { SKINS } from '${origin}/js/data.js';
    import { renderCarPreview, renderThemePreview } from '${origin}/js/game.js';
    const picks = [
      ['rouge', 'autoroute'],
      ['sport', 'ville'],
      ['f1rouge', 'nuit'],
      ['supercar', 'neon'],
      ['taxi', 'desert'],
      ['deuxcv', 'sunset'],
      ['monster', 'neige'],
      ['police', 'halloween'],
      ['limo', 'ete'],
    ];
    const grid = document.getElementById('grid');
    for (const [id, theme] of picks) {
      const skin = SKINS.find((s) => s.id === id);
      const tile = document.createElement('article');
      tile.className = 'tile';
      tile.innerHTML = '<canvas class="bg"></canvas><canvas class="car"></canvas><div class="name"></div>';
      tile.querySelector('.name').textContent = skin.name;
      grid.appendChild(tile);
      tile.dataset.theme = theme;
      renderCarPreview(tile.querySelector('canvas.car'), skin, 0, 168, 196);
    }
    requestAnimationFrame(() => {
      for (const tile of grid.children) {
        const r = tile.getBoundingClientRect();
        renderThemePreview(tile.querySelector('canvas.bg'), tile.dataset.theme, Math.round(r.width), Math.round(r.height), 0);
      }
      document.body.dataset.ready = '1';
    });
  </script>
</body></html>`;
}

function frameHtml(headline, imageUrl) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:#0d1226;
    font-family:Inter,"Noto Sans",sans-serif}
  .card{width:1080px;height:1920px;display:flex;flex-direction:column;align-items:center;
    background:radial-gradient(ellipse at top,#1b2450 0%,#0d1226 62%)}
  h1{margin:0;padding:72px 64px 28px;width:100%;box-sizing:border-box;text-align:center;
    font-size:64px;line-height:1.15;font-weight:800;letter-spacing:-0.5px;
    background:linear-gradient(180deg,#ffd54a,#ff8a3c);-webkit-background-clip:text;
    background-clip:text;color:transparent}
  .shot-wrap{flex:1;width:100%;display:flex;align-items:flex-start;justify-content:center;
    padding:8px 48px 48px;box-sizing:border-box}
  img{width:900px;height:1600px;object-fit:cover;object-position:top center;
    border-radius:36px;border:4px solid #2c3560;box-shadow:0 18px 50px rgba(0,0,0,.45);
    background:#0d1226}
</style></head>
<body>
  <div class="card">
    <h1>${headline.replace(/</g, '')}</h1>
    <div class="shot-wrap"><img src="${imageUrl}" alt=""></div>
  </div>
</body></html>`;
}

function demoSave() {
  const cleared = {};
  const best = {};
  const stars = {};
  const unlocked = [];
  for (let i = 1; i <= 15; i++) {
    cleared[i] = true;
    unlocked.push(i);
    stars[i] = i <= 5 ? 3 : 2;
    best[`auto:${i}`] = 800 + i * 90;
    best[`permisA:${i}`] = 700 + i * 80;
    best[`pilote:${i}`] = 640 + i * 70;
  }
  return {
    wallets: { auto: 1860, permisA: 940, pilote: 420 },
    unlockedLevels: unlocked,
    cleared,
    best,
    stars,
    skins: ['default', 'rouge', 'bleue', 'verte', 'sport', 'taxi', 'blocs', 'pixel'],
    skin: 'rouge',
    effects: ['trail', 'glow'],
    selectedEffects: ['glow'],
    tutorialDone: true,
    introRewardClaimed: true,
    trainingOfferSeen: true,
    tutorialCross: true,
    tutorialPermis: true,
    tutorialPilote: true,
    sound: false,
    music: false,
    streak: 4,
    lastLogin: new Date().toISOString().slice(0, 10),
    achievements: ['first_perfect', 'combo10'],
    totals: { runs: 28, perfects: 340, overtakes: 12 },
  };
}

async function prepareGamePage(page, origin, { width = 540, height = 960, dpr = 2 } = {}) {
  await setViewport(page, width, height, dpr);
  await navigate(page, origin + '/index.html');
  await page.evaluate(`
    (async () => {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if (window.caches) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      localStorage.setItem('roadtap_save_v1', ${JSON.stringify(JSON.stringify(demoSave()))});
      localStorage.removeItem('roadtap_leaderboard_local_v1');
    })()
  `);
  await navigate(page, origin + '/index.html');
  await page.evaluate(`
    (async () => {
      const { app } = await import('/js/state.js');
      window.__rtr = app;
      const banner = document.getElementById('version-banner');
      if (banner) banner.classList.add('hidden');
    })()
  `);
  await page.evaluate(`
    new Promise((resolve) => {
      const t0 = Date.now();
      const tick = () => {
        const menu = document.getElementById('screen-menu');
        if (menu && menu.classList.contains('active')) return resolve(true);
        if (Date.now() - t0 > 8000) return resolve(false);
        requestAnimationFrame(tick);
      };
      tick();
    })
  `);
}

async function startAutoTap(page) {
  await page.evaluate(`
    (() => {
      if (window.__rtrTap) clearInterval(window.__rtrTap);
      window.__rtrTap = setInterval(() => {
        const g = window.__rtr && window.__rtr.game;
        if (!g || !g.running || g.paused) return;
        const speed = g.effSpeed || g.speed || 300;
        const win = Math.max(7, (speed * 38) / 1000);
        for (const line of g.lines) {
          if (line.state !== 'pending') continue;
          if (line.type === 'crosswalk' && g.autoStop) continue;
          const axles = g.mode === 'auto' ? ['rear'] : ['front', 'rear'];
          for (const axle of axles) {
            if (line.hits[axle]) continue;
            const dy = g.distance - line.dist + g.axleDelta(axle);
            if (Math.abs(dy) <= win) {
              g.tap(axle, true);
              return;
            }
          }
        }
      }, 8);
    })()
  `);
}

async function stopAutoTap(page) {
  await page.evaluate('if (window.__rtrTap) { clearInterval(window.__rtrTap); window.__rtrTap = null; }');
}

async function waitFor(page, expression, timeoutMs = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const ok = await page.evaluate(expression);
    if (ok) return true;
    await sleep(50);
  }
  throw new Error('timeout: ' + expression.slice(0, 120));
}

async function click(page, selector) {
  const ok = await page.evaluate(`
    (() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      el.click();
      return true;
    })()
  `);
  if (!ok) throw new Error('élément introuvable: ' + selector);
}

async function captureGameplay(page, origin, levelId, rawName) {
  // 765×1360 @ 1080/765 : 9:16 exact, assez large pour que le HUD ne se replie pas.
  await prepareGamePage(page, origin, { width: 765, height: 1360, dpr: 1080 / 765 });
  await page.evaluate(`
    (async () => {
      const { LEVELS } = await import('/js/data.js');
      const { openLevel } = await import('/js/session.js');
      const level = LEVELS.find((l) => l.id === ${levelId});
      openLevel(level);
    })()
  `);
  await waitFor(page, `document.getElementById('hud') && !document.getElementById('hud').classList.contains('hidden')`);
  await startAutoTap(page);
  const city = levelId === 4;
  await waitFor(
    page,
    `(() => {
      const g = window.__rtr && window.__rtr.game;
      if (!g || !g.running) return false;
      const popup = (g.popups || []).find((p) => /PARFAIT/.test(p.text) && p.life > 0.5);
      if (!popup) return false;
      const combo = document.getElementById('hud-combo')?.textContent || '';
      if (!combo.includes('COMBO')) return false;
      const aligned = (g.lines || []).some((l) => Math.abs(g.lineY(l) - g.wheelY) <= 12);
      if (!aligned) return false;
      const trafficNear = [...(g.oncoming || []), ...(g.sameDir || [])].some((c) => {
        const y = g.wheelY + g.distance - c.p;
        return Math.abs(y - g.wheelY) < 200;
      });
      if (trafficNear) return false;
      if (${city ? 'true' : 'false'}) {
        const cityCue = !!(g.ped || (g.lines || []).some((l) => l.type === 'crosswalk' && Math.abs(g.lineY(l) - g.wheelY) < 360));
        if (!cityCue) return false;
      }
      return true;
    })()`,
    city ? 24000 : 18000
  );
  await setViewport(page, 765, 1360, 1080 / 765);
  await page.evaluate(`
    (() => {
      const g = window.__rtr && window.__rtr.game;
      if (!g) return;
      g.paused = true;
      if (typeof g.render === 'function') g.render();
    })()
  `);
  await sleep(60);
  const buf = await page.screenshot();
  fs.writeFileSync(path.join(RAW, rawName), buf);
  await stopAutoTap(page);
  await page.evaluate(`
    (() => {
      const g = window.__rtr && window.__rtr.game;
      if (g) g.running = false;
    })()
  `);
}

async function capturePiloteOvertake(page, origin, rawName) {
  await prepareGamePage(page, origin, { width: 765, height: 1360, dpr: 1080 / 765 });
  await page.evaluate(`
    (async () => {
      const { LEVELS } = await import('/js/data.js');
      const { openLevel } = await import('/js/session.js');
      openLevel(LEVELS.find((l) => l.id === 11));
    })()
  `);
  await waitFor(page, `document.getElementById('hud') && !document.getElementById('hud').classList.contains('hidden')`);
  await startAutoTap(page);
  await waitFor(
    page,
    `(() => {
      const g = window.__rtr && window.__rtr.game;
      if (!g || !g.running || g.mode !== 'pilote') return false;
      if (g.carXFrac < 0.55) return false;
      return (g.sameDir || []).some((c) => {
        if (c.overtaken) return false;
        const sy = g.wheelY + g.distance - c.p;
        return sy > g.wheelY - 280 && sy < g.wheelY + 40;
      });
    })()`,
    20000
  );
  await page.evaluate(`window.__rtr.game.swipeLeft()`);
  await waitFor(
    page,
    `(() => {
      const overlay = document.getElementById('continue-overlay');
      if (overlay && overlay.classList.contains('active')) return false;
      const g = window.__rtr && window.__rtr.game;
      if (!g || !g.running || g.paused) return false;
      if (g.carXFrac > 0.42) return false;
      const target = (g.sameDir || []).find((c) => c.overtaken);
      if (!target) return false;
      const sy = g.wheelY + g.distance - target.p;
      const alongside = sy > g.wheelY - 80 && sy < g.wheelY + 190;
      const bonus = (g.popups || []).some((p) => /DÉPASSEMENT/.test(p.text) && p.life > 0.35);
      return alongside && bonus;
    })()`,
    4000
  );
  await setViewport(page, 765, 1360, 1080 / 765);
  await page.evaluate(`
    (() => {
      const g = window.__rtr && window.__rtr.game;
      if (!g) return;
      g.paused = true;
      g.popups = (g.popups || []).filter((p) => /DÉPASSEMENT/.test(p.text));
      if (typeof g.render === 'function') g.render();
    })()
  `);
  await sleep(60);
  fs.writeFileSync(path.join(RAW, rawName), await page.screenshot());
  await stopAutoTap(page);
  await page.evaluate(`
    (() => {
      const g = window.__rtr && window.__rtr.game;
      if (g) g.running = false;
    })()
  `);
}

async function captureUi(page, origin, rawName, setupExpr, readyExpr) {
  await prepareGamePage(page, origin);
  await page.evaluate(setupExpr);
  await waitFor(page, readyExpr, 12000);
  await sleep(250);
  const buf = await page.screenshot();
  fs.writeFileSync(path.join(RAW, rawName), buf);
}

function listingMarkdown() {
  if (TITLE.length > 30) throw new Error('titre trop long');
  if (SHORT_DESC.length > 80) throw new Error('description courte trop longue: ' + SHORT_DESC.length);
  const full = `Road Tap Racer est un jeu d'arcade de rythme façon Piano Tiles, au volant.

Tape l'écran au moment exact où les roues de ta voiture atteignent la ligne blanche. Le jugement est PARFAIT (±45 ms), BIEN ou OK. Enchaîne les PARFAIT pour le combo et le score.

COMMENT JOUER
• Auto école (niveaux 1 à 5) : tape n'importe où.
• Permis A (niveaux 6 à 10) : chaque ligne se joue deux fois, essieu avant puis arrière.
• Pilote (niveaux 11 à 15) : change de voie pour doubler, puis reviens à droite.

CONTENU
• 15 niveaux, puis Survie ∞
• 11 thèmes de route, dont la ville et ses passages piétons
• Défi du jour, quêtes de la semaine, 27 succès
• Classement local, et classement en ligne si tu te connectes

BOUTIQUE 100 % COSMÉTIQUE
29 voitures, effets visuels, thèmes et packs de sons. Rien n'achète de vies, de points ni de niveaux. Cette version n'a ni publicité ni achat intégré.

HORS LIGNE ET COMPTE
Le jeu est gratuit. On joue sans compte et sans pseudo. Après le premier chargement, les parties restent jouables hors ligne. La connexion Google est optionnelle : elle sert uniquement au classement en ligne et à la sauvegarde cloud.

Parties courtes, timing serré, zéro pub.`;

  return `# Fiche Google Play — Road Tap Racer (FR)

Textes prêts à coller dans la Play Console. Version du jeu : **v1.3.104**.
Aucun chiffre d'audience inventé. Captures = jeu réel lancé en local.

## Identité

| Champ | Valeur |
|---|---|
| Titre | \`${TITLE}\` |
| Titre — caractères | ${TITLE.length} / 30 |
| Package TWA | \`uk.roadtap.game\` |
| Catégorie | Jeux → Arcade |
| Tags suggérés | arcade, rythme, réflexes, voiture, hors ligne |
| Prix | Gratuit |
| Publicité | Non |
| Achats intégrés | Non (code actuel) |
| Site | https://roadtap.uk |
| E-mail d'assistance | contact@roadtap.uk |

## Description courte

\`${SHORT_DESC}\`

Caractères : **${SHORT_DESC.length} / 80**

## Description longue

\`\`\`
${full}
\`\`\`

Caractères : **${full.length} / 4000**

## Coordonnées store

| Champ | URL / valeur |
|---|---|
| Politique de confidentialité | https://roadtap.uk/privacy.html |
| Conditions d'utilisation | https://roadtap.uk/cgu.html |
| Mentions légales | https://roadtap.uk/mentions-legales.html |
| E-mail | contact@roadtap.uk |

## Classification IARC (notes)

Répondre au questionnaire Play Console. Attendu : **PEGI 3 / ESRB Everyone**.

- Pas de violence réaliste, pas de peur, pas de langage grossier.
- Pas de contenu sexuel, pas de drogues, pas de jeux d'argent.
- Pas de publicité.
- Interaction utilisateurs : pseudo public dans le classement en ligne, demandes d'amis par pseudo. Pas de chat libre.
- Achats numériques : aucun dans le code actuel.
- Partage de position : non.

## Sécurité des données (notes)

| Donnée | Collecte | Partage | Finalité |
|---|---|---|---|
| Progression locale (\`localStorage\`) | Non envoyée tant que le joueur ne se connecte pas | Non | Fonctionnement du jeu |
| Compte Google (uid, e-mail, nom d'affichage) | Optionnelle | Non vendue | Classement + sauvegarde cloud |
| Pseudo | Optionnelle, publique si score envoyé | Visible dans le classement | Affichage du score |
| Scores / temps | Optionnelle, après Google + pseudo | Lecture publique du classement | Classement, saisons, défi du jour |
| Analytics agrégés Firebase | Best-effort, sans compte obligatoire | Non | Stabilité / usage |
| Position, contacts, photos, micro | Non | Non | — |

- Chiffrement en transit : HTTPS.
- Suppression : vider les données du navigateur pour le local ; e-mail \`contact@roadtap.uk\` ou issue GitHub pour le cloud / classement (sous 30 jours).
- Les règles RTDB et App Check sont décrites dans \`docs/FIREBASE.md\` et \`PRIVACY.md\`.

## Assets à téléverser

- Icône haute résolution : \`store/icon-512.png\` (512×512, fond opaque, sans coins transparents)
- Image de présentation : \`store/feature-graphic-1024x500.png\` (1024×500)
- Captures téléphone : \`store/screenshots/01-gameplay-autoroute.png\` … \`05-defis-classement.png\` (1080×1920)

Régénérer : \`node tools/make_store_assets.mjs\`
`;
}

async function copyArtifacts() {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  const files = [
    path.join(STORE, 'icon-512.png'),
    path.join(STORE, 'feature-graphic-1024x500.png'),
    ...SHOT_SPECS.map((s) => path.join(SHOTS, s.file)),
  ];
  for (const f of files) {
    fs.copyFileSync(f, path.join(ARTIFACTS, path.basename(f)));
  }
}

async function rebuildShot03(page, origin) {
  if (!fs.existsSync(path.join(RAW, 'tier-auto.png')) || !fs.existsSync(path.join(RAW, 'tier-permis.png'))) {
    throw new Error('tranches Auto école / Permis A manquantes');
  }
  await capturePiloteOvertake(page, origin, 'tier-pilote.png');
  page._origin = origin;
  await renderHtmlPng(page, tiersHtml(origin), 1080, 1920, path.join(SHOTS, '03-niveaux-survie.png'));
  fs.copyFileSync(path.join(SHOTS, '03-niveaux-survie.png'), path.join(RAW, '03-niveaux-survie.png'));
  assertPng(path.join(RAW, 'tier-pilote.png'), 1080, 1920, 4 * 1024 * 1024);
  assertPng(path.join(SHOTS, '03-niveaux-survie.png'), 1080, 1920);
  fs.mkdirSync(ARTIFACTS, { recursive: true });
  fs.copyFileSync(path.join(SHOTS, '03-niveaux-survie.png'), path.join(ARTIFACTS, '03-niveaux-survie.png'));
}

async function main() {
  fs.mkdirSync(RAW, { recursive: true });
  const only03 = process.argv.includes('--only-03');
  const { server, origin } = await startStaticServer();
  const chrome = await launchChrome();
  const { page } = chrome;
  page._origin = origin;
  try {
    if (only03) {
      console.log('→ capture Pilote : dépassement');
      await rebuildShot03(page, origin);
      console.log('OK 03-niveaux-survie.png');
      return;
    }
    console.log('→ icône 512');
    await renderHtmlPng(page, iconHtml(origin), 512, 512, path.join(STORE, 'icon-512.png'));

    console.log('→ bannière 1024×500');
    await renderHtmlPng(page, featureHtml(origin), 1024, 500, path.join(STORE, 'feature-graphic-1024x500.png'));

    console.log('→ capture gameplay autoroute');
    await captureGameplay(page, origin, 1, SHOT_SPECS[0].raw);

    console.log('→ capture gameplay ville');
    await captureGameplay(page, origin, 4, SHOT_SPECS[1].raw);

    console.log('→ tranches de difficulté');
    await captureGameplay(page, origin, 1, 'tier-auto.png');
    await captureGameplay(page, origin, 6, 'tier-permis.png');
    await capturePiloteOvertake(page, origin, 'tier-pilote.png');

    console.log('→ capture défis');
    await captureUi(
      page,
      origin,
      SHOT_SPECS[4].raw,
      `(() => { document.getElementById('btn-more').click(); document.getElementById('btn-challenges').click(); })()`,
      `document.getElementById('screen-challenges')?.classList.contains('active') && !/Chargement/.test(document.getElementById('challenge-lb')?.textContent || 'Chargement')`
    );

    console.log('→ cartes Play 1080×1920');
    page._origin = origin;
    for (const spec of SHOT_SPECS.filter((s) => s.framed)) {
      const html = frameHtml(spec.headline, origin + '/store/screenshots/raw/' + spec.raw);
      await renderHtmlPng(page, html, 1080, 1920, path.join(SHOTS, spec.file));
    }
    await renderHtmlPng(page, tiersHtml(origin), 1080, 1920, path.join(SHOTS, '03-niveaux-survie.png'));
    fs.copyFileSync(path.join(SHOTS, '03-niveaux-survie.png'), path.join(RAW, '03-niveaux-survie.png'));
    await renderHtmlPng(page, mosaicHtml(origin), 1080, 1920, path.join(SHOTS, '04-boutique-garage.png'));
    fs.copyFileSync(path.join(SHOTS, '04-boutique-garage.png'), path.join(RAW, '04-boutique-garage.png'));

    fs.writeFileSync(path.join(STORE, 'PLAY_LISTING_FR.md'), listingMarkdown());
    for (const stale of ['screenshot-menu-1080x1920.png', 'screenshot-gameplay-1080x1920.png', '_render.html']) {
      const p = path.join(STORE, stale);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }

    const report = [];
    report.push(assertPng(path.join(STORE, 'icon-512.png'), 512, 512));
    report.push(assertPng(path.join(STORE, 'feature-graphic-1024x500.png'), 1024, 500));
    for (const spec of SHOT_SPECS) {
      report.push({ file: spec.raw, ...assertPng(path.join(RAW, spec.raw), 1080, 1920, 4 * 1024 * 1024) });
      report.push({ file: spec.file, ...assertPng(path.join(SHOTS, spec.file), 1080, 1920) });
    }
    await copyArtifacts();
    console.log('OK assets Play');
    console.log(JSON.stringify({
      icon: assertPng(path.join(STORE, 'icon-512.png'), 512, 512),
      feature: assertPng(path.join(STORE, 'feature-graphic-1024x500.png'), 1024, 500),
      shots: SHOT_SPECS.map((s) => ({ file: s.file, ...assertPng(path.join(SHOTS, s.file), 1080, 1920) })),
      titleChars: TITLE.length,
      shortChars: SHORT_DESC.length,
    }, null, 2));
  } finally {
    await chrome.close();
    server.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
