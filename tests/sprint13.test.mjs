import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  nextRankDelta,
  countUpPlan,
  countUpAt,
  xpAnimPlan,
  overReducedMotion,
  perfectPercent,
} from '../js/over-run.js';
import {
  SHARE_CARD_W,
  SHARE_CARD_H,
  shareCardFilename,
  renderShareCard,
  renderShareCardBlob,
  shareScoreCard,
} from '../js/share-card.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
const shareSrc = readFileSync(new URL('../js/share-card.js', import.meta.url), 'utf8');
const replayShareSrc = readFileSync(new URL('../js/replay-share.js', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.117'"), true);
assert.equal(sw.includes('roadtap-v123'), true);
assert.equal(version.version, '1.3.117');
assert.equal(ci.includes('node tests/sprint13.test.mjs'), true);
assert.ok(sw.includes("'./js/share-card.js'"));
assert.ok(sw.includes("'./js/over-run.js'"));

const overHtml = html.slice(html.indexOf('id="screen-over"'), html.indexOf('id="pause-overlay"'));
for (const id of [
  'over-title',
  'over-score',
  'over-time',
  'over-stats',
  'over-coins',
  'over-rank',
  'over-ghost',
  'btn-ghost-retry',
  'btn-ghost-send',
  'btn-replay',
  'btn-challenge-friend',
  'btn-share-replay',
  'btn-share',
  'btn-over-next',
  'btn-retry',
  'btn-over-levels',
  'btn-share-card',
  'over-next-rank',
  'over-xp',
  'over-xp-fill',
  'btn-over-season',
]) {
  assert.ok(overHtml.includes(`id="${id}"`), `écran de fin conserve/ajoute #${id}`);
}
assert.ok(overHtml.includes('Rejouer'));
assert.ok(overHtml.includes('Partager la carte'));
assert.ok(overHtml.includes('Défier un ami'));
assert.ok(css.includes('.over-studio') || css.includes('#screen-over.over-studio'));
assert.ok(sessionSrc.includes('presentOverRetention'));
assert.ok(sessionSrc.includes('nextRankDelta'));
assert.ok(replayShareSrc.includes("on('btn-share-card'"));
assert.ok(shareSrc.includes('navigator.share') || shareSrc.includes('nav.share'));

const board = [
  { score: 5000, key: 'a' },
  { score: 4200, key: 'b' },
  { score: 3000, key: 'c' },
  { score: 1800, key: 'me' },
];

const empty = nextRankDelta({ score: 1200, entries: [], isRecord: false });
assert.equal(empty.kind, 'empty');
assert.ok(empty.text.includes('#1'));

const emptyRecord = nextRankDelta({ score: 1200, entries: [], isRecord: true });
assert.equal(emptyRecord.kind, 'record');
assert.ok(emptyRecord.text.includes('Nouveau record'));

const first = nextRankDelta({ score: 5000, entries: board, rank: 1, playerKey: 'a' });
assert.equal(first.kind, 'first');
assert.equal(first.text, '#1 du classement !');

const ahead = nextRankDelta({ score: 5400, entries: board, rank: 0, playerKey: 'new' });
assert.equal(ahead.kind, 'first');
assert.equal(ahead.text, '#1 du classement !');

const chase = nextRankDelta({ score: 1800, entries: board, rank: 4, playerKey: 'me' });
assert.equal(chase.kind, 'chase');
assert.equal(chase.delta, 1200);
assert.equal(chase.targetRank, 3);
assert.equal(chase.text, 'Plus que +1200 pts pour passer #3');

const mid = nextRankDelta({
  score: 2880,
  entries: [
    { score: 5000, key: 'a' },
    { score: 4200, key: 'b' },
    { score: 3000, key: 'c' },
    { score: 2880, key: 'me' },
  ],
  rank: 4,
  playerKey: 'me',
});
assert.equal(mid.text, 'Plus que +120 pts pour passer #3');
assert.equal(mid.delta, 120);

const unranked = nextRankDelta({
  score: 900,
  entries: board,
  rank: 0,
  playerKey: 'ghost-player',
});
assert.equal(unranked.kind, 'unranked');
assert.ok(unranked.text.includes('entrer au classement') || unranked.text.includes('Plus que +'));
assert.ok(unranked.delta > 0);

assert.equal(overReducedMotion({ reduceAnims: true }, false), true);
assert.equal(overReducedMotion({ reduceFx: true }, false), true);
assert.equal(overReducedMotion({}, true), true);
assert.equal(overReducedMotion({}, false), false);

const instantScore = countUpPlan({ from: 0, to: 2400, durationMs: 800, reduced: true });
assert.equal(instantScore.instant, true);
assert.equal(instantScore.to, 2400);
assert.equal(instantScore.durationMs, 0);

const animScore = countUpPlan({ from: 0, to: 2400, durationMs: 800, reduced: false });
assert.equal(animScore.instant, false);
assert.equal(countUpAt(0, 2400, 0), 0);
assert.equal(countUpAt(0, 2400, 1), 2400);
assert.ok(countUpAt(0, 2400, 0.5) > 0 && countUpAt(0, 2400, 0.5) < 2400);

const instantCoins = countUpPlan({ from: 0, to: 42, durationMs: 700, reduced: true });
assert.equal(instantCoins.instant, true);
assert.equal(instantCoins.to, 42);

const xpInstant = xpAnimPlan({ prevXp: 10, nextXp: 40, reduced: true });
assert.equal(xpInstant.instant, true);
assert.equal(xpInstant.durationMs, 0);
assert.equal(xpInstant.gained, 30);

const xpAnim = xpAnimPlan({ prevXp: 0, nextXp: 20, reduced: false });
assert.equal(xpAnim.instant, false);
assert.ok(xpAnim.durationMs > 0);
assert.equal(xpAnim.fromRatio < xpAnim.toRatio || xpAnim.tierUp, true);

const xpTier = xpAnimPlan({ prevXp: 80, nextXp: 200, reduced: false });
assert.equal(xpTier.tierUp, true);

assert.equal(perfectPercent({ perfects: 8, goods: 2, passables: 0, misses: 0 }), 80);
assert.equal(perfectPercent({}), 100);

function makeCanvas() {
  const ctx = new Proxy(
    {},
    {
      get(t, k) {
        if (k === 'measureText') return (s) => ({ width: String(s).length * 8 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
      },
      set() {
        return true;
      },
    },
  );
  return {
    width: 0,
    height: 0,
    style: {},
    getContext: () => ctx,
    toBlob: (cb) => cb(new Blob([Uint8Array.from([137, 80, 78, 71])], { type: 'image/png' })),
  };
}

const canvas = makeCanvas();
renderShareCard(canvas, {
  pseudo: 'Gautier',
  levelName: 'Autoroute',
  modeName: 'Auto école',
  score: 4321,
  avgMs: 38,
  perfectPct: 86,
  comboMax: 14,
  fever: true,
  carId: 'rouge',
  badge: '🏆 Record perso',
});
assert.equal(canvas.width, SHARE_CARD_W);
assert.equal(canvas.height, SHARE_CARD_H);
assert.equal(SHARE_CARD_W, 1080);
assert.equal(SHARE_CARD_H, 1350);
assert.equal(shareCardFilename('Autoroute Nord'), 'roadtap-score-autoroute-nord.png');
assert.equal(shareCardFilename(''), 'roadtap-score-run.png');

const packed = await renderShareCardBlob(
  { levelName: 'Ville', score: 10, pseudo: 'Pilote' },
  { createCanvas: () => makeCanvas() },
);
assert.equal(packed.filename, 'roadtap-score-ville.png');
assert.equal(packed.blob.type, 'image/png');

let downloaded = '';
let copied = '';
let toasted = '';
const fallback = await shareScoreCard({
  data: { levelName: 'Ville', score: 99, pseudo: 'Pilote', modeName: 'Auto école' },
  createCanvas: () => makeCanvas(),
  navigator: {},
  clipboard: {
    writeText: async (t) => {
      copied = t;
    },
  },
  toast: (m) => {
    toasted = m;
  },
  download: (_blob, name) => {
    downloaded = name;
  },
  url: 'https://roadtap.uk/?challenge=abc',
});
assert.equal(fallback.mode, 'download');
assert.equal(downloaded, 'roadtap-score-ville.png');
assert.equal(copied, 'https://roadtap.uk/?challenge=abc');
assert.ok(toasted.includes('Carte téléchargée'));
assert.ok(toasted.includes('copié'));

let shared = null;
const native = await shareScoreCard({
  data: { levelName: 'Nuit', score: 12, pseudo: 'Pilote' },
  createCanvas: () => makeCanvas(),
  navigator: {
    canShare: (payload) => !!(payload && payload.files && payload.files.length),
    share: async (payload) => {
      shared = payload;
    },
  },
  url: 'https://roadtap.uk/?challenge=xyz',
  text: 'defi',
  title: 'Road Tap Racer',
});
assert.equal(native.mode, 'share-files');
assert.ok(shared && shared.files && shared.files.length === 1);
assert.equal(shared.url, 'https://roadtap.uk/?challenge=xyz');
assert.equal(shared.files[0].name || shared.files[0].filename, 'roadtap-score-nuit.png');

console.log('OK - sprint 13 : écran de fin animé, delta de rang, carte PNG, version 1.3.117');
