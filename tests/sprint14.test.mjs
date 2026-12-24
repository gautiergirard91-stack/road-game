import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  clampDt,
  capDpr,
  fillPool,
  acquirePoolSlot,
  acquireOldestSlot,
  compactInPlace,
  createGradientCache,
  makePopupSlot,
  makeConfettiSlot,
  MAX_DT,
  MAX_DPR,
  POPUP_POOL,
} from '../js/perf.js';
import { handleRequest, SERVICE_VERSION } from '../worker/src/index.js';
import { isAllowedOrigin } from '../worker/src/cors.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
const audioSrc = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
const scenerySrc = readFileSync(new URL('../js/scenery.js', import.meta.url), 'utf8');
const wrangler = readFileSync(new URL('../worker/wrangler.toml', import.meta.url), 'utf8');
const workerReadme = readFileSync(new URL('../worker/README.md', import.meta.url), 'utf8');
const workerIndex = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.118'"), true);
assert.equal(sw.includes('roadtap-v124'), true);
assert.equal(version.version, '1.3.118');
assert.equal(ci.includes('node tests/sprint14.test.mjs'), true);
assert.ok(sw.includes("'./js/perf.js'"));

assert.equal(clampDt(1 / 120) > 0 && clampDt(1 / 120) < 0.01, true);
assert.equal(clampDt(2.5), MAX_DT);
assert.equal(clampDt(-1), 0);
assert.equal(clampDt(NaN), 0);
assert.equal(clampDt(Infinity), 0);
assert.equal(capDpr(3), MAX_DPR);
assert.equal(capDpr(1.5), 1.5);
assert.equal(capDpr(0), 1);
assert.equal(capDpr(undefined), 1);

const pool = fillPool(4, makePopupSlot);
assert.equal(pool.length, 4);
assert.equal(pool.every((p) => p.alive === false), true);
const a = acquirePoolSlot(pool);
a.alive = true;
a.life = 0.4;
const b = acquirePoolSlot(pool);
b.alive = true;
b.life = 0.1;
assert.equal(acquirePoolSlot(pool) !== a, true);
pool[2].alive = true;
pool[3].alive = true;
pool[2].life = 0.8;
pool[3].life = 0.05;
const recycled = acquireOldestSlot(pool);
assert.equal(recycled, pool[3], 'pool saturé : recycle le slot le plus avancé');

const rings = fillPool(3, () => ({ alive: false, r: 8 }));
rings[0].alive = true;
assert.equal(acquirePoolSlot(rings), rings[1]);

const confetti = fillPool(2, makeConfettiSlot);
assert.equal(confetti.length, 2);
assert.equal(POPUP_POOL >= 16, true);

const live = [{ id: 1, keep: true }, { id: 2, keep: false }, { id: 3, keep: true }];
compactInPlace(live, (x) => x.keep);
assert.deepEqual(live.map((x) => x.id), [1, 3]);

const cache = createGradientCache();
let created = 0;
cache.sync('390x844:night');
const g1 = cache.get('sky', () => {
  created++;
  return { id: created };
});
const g2 = cache.get('sky', () => {
  created++;
  return { id: created };
});
assert.equal(g1, g2);
assert.equal(created, 1);
assert.equal(cache.size(), 1);
cache.sync('360x640:night');
assert.equal(cache.size(), 0, 'resize / thème : le cache de gradients est invalidé');

assert.ok(gameSrc.includes("from './perf.js'"));
assert.ok(gameSrc.includes('clampDt('));
assert.ok(sessionSrc.includes('clampDt(app.lastT'));
assert.ok(gameSrc.includes('cachedSkyGradient'));
assert.ok(gameSrc.includes('cachedVignette'));
assert.ok(gameSrc.includes('fillPool(POPUP_POOL'));
assert.ok(gameSrc.includes('fillPool(CONFETTI_POOL'));
assert.ok(gameSrc.includes('capDpr('));
assert.equal(gameSrc.includes('this.popups.push('), false);
assert.equal(gameSrc.includes('this.confetti.push('), false);
assert.equal(gameSrc.includes('this.confetti.filter('), false);
assert.equal(gameSrc.includes('this.popups.filter('), false);
assert.ok(sessionSrc.includes('clampDt('));
assert.ok(scenerySrc.includes('lampHalo'));
assert.ok(audioSrc.includes('export function warmAudio'));
assert.ok(audioSrc.includes('getNoise(c)'));
assert.ok(audioSrc.includes('audioWarmed'));

assert.ok(html.includes('viewport-fit=cover'));
assert.ok(css.includes('env(safe-area-inset-top)'));
assert.ok(css.includes('env(safe-area-inset-bottom)'));
assert.ok(css.includes('env(safe-area-inset-left)'));
assert.ok(css.includes('overflow-x: hidden'));
assert.ok(css.includes('min-height: 44px'));
assert.ok(css.includes('@media (max-width: 390px)'));
assert.ok(css.includes('@media (max-width: 360px)'));
assert.ok(css.includes('#btn-hud-help'));
assert.ok(css.includes('max-width: 100%'));

assert.equal(SERVICE_VERSION, '1.3.118');
assert.ok(workerIndex.includes("path === '/health'"));
assert.ok(wrangler.includes('api.roadtap.uk'));
assert.ok(wrangler.includes('FIREBASE_SERVICE_ACCOUNT_JSON'));
assert.ok(wrangler.includes('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'));
assert.equal(wrangler.includes('BEGIN PRIVATE KEY'), false);
assert.ok(workerReadme.includes('FIREBASE_SERVICE_ACCOUNT_JSON'));
assert.ok(workerReadme.includes('GOOGLE_PLAY_SERVICE_ACCOUNT_JSON'));
assert.ok(workerReadme.includes('GET /health'));

assert.equal(isAllowedOrigin('https://roadtap.uk', { ENV: 'production' }), true);
assert.equal(isAllowedOrigin('https://evil.example', { ENV: 'production' }), false);
assert.equal(isAllowedOrigin('http://localhost:8080', { ENV: 'production' }), false);
assert.equal(isAllowedOrigin('http://localhost:8080', { ENV: 'dev' }), true);

const health = await handleRequest(
  new Request('https://api.roadtap.uk/health', { headers: { Origin: 'https://roadtap.uk' } }),
  { ENV: 'production' },
);
assert.equal(health.status, 200);
assert.equal(health.headers.get('Access-Control-Allow-Origin'), 'https://roadtap.uk');
assert.deepEqual(await health.json(), { ok: true, service: 'roadtap-api', version: '1.3.118' });

const denied = await handleRequest(
  new Request('https://api.roadtap.uk/health', { headers: { Origin: 'https://evil.example' } }),
  { ENV: 'production' },
);
assert.equal(denied.headers.get('Access-Control-Allow-Origin'), null);

const score = await handleRequest(
  new Request('https://api.roadtap.uk/api/score', {
    method: 'POST',
    headers: { Origin: 'https://roadtap.uk', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      uid: 'playerUid1234567890abcd',
      pseudo: 'Pilote',
      mode: 'classic',
      levelId: 3,
      score: 4200,
      perfects: 18,
      goods: 6,
      misses: 1,
      durationMs: 45000,
    }),
  }),
  { ENV: 'production' },
);
assert.equal(score.status, 200);
const scoreBody = await score.json();
assert.equal(scoreBody.ok, true);
assert.equal(scoreBody.persisted, false);

const billing = await handleRequest(
  new Request('https://api.roadtap.uk/api/billing/verify', {
    method: 'POST',
    headers: { Origin: 'https://roadtap.uk', 'Content-Type': 'application/json' },
    body: JSON.stringify({ purchaseToken: 'token_abc12345', sku: 'supporter_pack', packageName: 'uk.roadtap.game' }),
  }),
  { ENV: 'production' },
);
assert.equal(billing.status, 503);
assert.equal((await billing.json()).reason, 'BILLING_UNCONFIGURED');

console.log('OK - sprint 14 : 120 Hz, pools, cache gradients, Worker /health, petits écrans, version 1.3.118');
