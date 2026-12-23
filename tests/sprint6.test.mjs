import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  encodeReplay,
  decodeReplay,
  extractPayload,
  buildReplayUrl,
  buildChallengeUrl,
  readReplayFromLocation,
  runToSharePayload,
} from '../js/replay-codec.js';
import {
  buildGhostTimeline,
  pushGhostSample,
  sampleGhostTimeline,
  liveGhostDelta,
  formatGhostDelta,
  ghostDeltaTone,
  evaluateGhostDuel,
  challengeShareMessage,
  ghostHudState,
  GHOST_OPACITY,
  GHOST_LANE_RIGHT,
  GHOST_LANE_LEFT,
} from '../js/ghost.js';

assert.ok(GHOST_OPACITY >= 0.4 && GHOST_OPACITY <= 0.45, 'opacité fantôme 40–45 %');

const sample = {
  levelId: 4,
  mode: 'auto',
  score: 1280,
  perfectCount: 18,
  comboMax: 9,
  seed: 424242,
  timeMs: 18200,
  carId: 'rouge',
  playerName: 'Gautier',
  completed: true,
  taps: [
    { a: 'rear', t: 420, x: 0.51, y: 0.8 },
    { a: 'rear', t: 980, x: 0.48, y: 0.79 },
    { a: 'front', t: 1410 },
    { a: 'rear', miss: 1, t: 1900 },
    { a: 'laneL', lane: 'left', t: 2400 },
    { a: 'laneR', lane: 'right', t: 2800 },
  ],
};

const payload = encodeReplay(sample);
const decoded = decodeReplay(payload);
assert.equal(decoded.ok, true, 'payload v1.3.106+ toujours décodable');
assert.equal(decoded.replay.levelId, 4);
assert.equal(decoded.replay.score, 1280);
assert.equal(decoded.replay.playerName, 'Gautier');
assert.equal(decoded.replay.taps.length, sample.taps.length);
assert.equal(runToSharePayload(sample), payload);

const oldUrl = `https://roadtap.uk/?replay=${payload}`;
assert.equal(extractPayload(oldUrl), payload, 'URL ?replay= rétrocompatible');
assert.equal(extractPayload(`#replay=${payload}`), payload);
assert.equal(extractPayload(`https://roadtap.uk/#replay=${payload}`), payload);
assert.equal(readReplayFromLocation({ search: `?replay=${payload}`, hash: '' }).present, true);
assert.equal(readReplayFromLocation({ search: `?replay=${payload}`, hash: '' }).payload, payload);
assert.equal(readReplayFromLocation({ search: `?replay=${payload}`, hash: '' }).kind, 'replay');
assert.equal(readReplayFromLocation({ search: '', hash: `#replay=${payload}` }).payload, payload);
assert.ok(buildReplayUrl(payload, 'https://roadtap.uk').startsWith('https://roadtap.uk/?replay='));

const challengeUrl = buildChallengeUrl(payload, 'https://roadtap.uk');
assert.ok(challengeUrl.startsWith('https://roadtap.uk/?challenge='));
assert.equal(extractPayload(challengeUrl), payload);
assert.equal(extractPayload(`#challenge=${payload}`), payload);
assert.equal(readReplayFromLocation({ search: `?challenge=${payload}`, hash: '' }).kind, 'challenge');
assert.equal(readReplayFromLocation({ search: `?challenge=${payload}`, hash: '' }).payload, payload);
assert.equal(decodeReplay(extractPayload(challengeUrl)).replay.score, 1280);
assert.ok(buildChallengeUrl('A'.repeat(1900), 'https://roadtap.uk').includes('#challenge='));

assert.equal(challengeShareMessage(1280), "J'ai fait 1280 pts sur Road Tap Racer — bats mon fantôme !");
assert.equal(liveGhostDelta(1400, 1260), 140);
assert.equal(liveGhostDelta(1200, 1280), -80);
assert.equal(formatGhostDelta(140), '👻 +140');
assert.equal(formatGhostDelta(-80), '👻 -80');
assert.equal(formatGhostDelta(0), '👻 0');
assert.equal(ghostDeltaTone(140), 'ahead');
assert.equal(ghostDeltaTone(-80), 'behind');
assert.equal(ghostDeltaTone(0), 'tied');

const win = evaluateGhostDuel(1400, 1280, 'Gautier');
assert.equal(win.outcome, 'victory');
assert.equal(win.title, 'VICTOIRE !');
assert.equal(win.delta, 120);
const lose = evaluateGhostDuel(900, 1280, 'Gautier');
assert.equal(lose.outcome, 'defeat');
assert.equal(lose.title, 'BATTU PAR Gautier');
const tie = evaluateGhostDuel(1280, 1280, 'Gautier');
assert.equal(tie.outcome, 'tie');
assert.equal(tie.title, 'ÉGALITÉ');

const laneTl = buildGhostTimeline({
  ...sample,
  mode: 'pilote',
  timeMs: 4000,
  score: 500,
  taps: [
    { a: 'rear', t: 400 },
    { a: 'laneL', lane: 'left', t: 800 },
    { a: 'rear', t: 1200 },
    { a: 'laneR', lane: 'right', t: 2000 },
  ],
});
assert.equal(laneTl.events.filter((e) => e.kind === 'lane').length, 2);
assert.equal(laneTl.scoringTaps, 2);

const atStart = sampleGhostTimeline(laneTl, 0, { t: 0, carX: 0, score: 0, done: false });
assert.ok(Math.abs(atStart.carX - GHOST_LANE_RIGHT) < 0.02, 'départ voie de droite');
assert.equal(atStart.score, 0);

const atLeft = sampleGhostTimeline(laneTl, 1400, { t: 0, carX: 0, score: 0, done: false });
assert.ok(atLeft.carX < 0.5, `après laneL le fantôme est à gauche (carX=${atLeft.carX})`);
assert.ok(atLeft.score > 0, 'score interpolé après les taps');

const atRight = sampleGhostTimeline(laneTl, 2800, { t: 0, carX: 0, score: 0, done: false });
assert.ok(atRight.carX > 0.55, `après laneR le fantôme revient à droite (carX=${atRight.carX})`);

const atEnd = sampleGhostTimeline(laneTl, 4000, { t: 0, carX: 0, score: 0, done: false });
assert.equal(atEnd.score, 500);
assert.equal(atEnd.done, true);

const rec = buildGhostTimeline(sample);
pushGhostSample(rec, 0, GHOST_LANE_RIGHT, 0);
pushGhostSample(rec, 1000, 0.5, 100);
pushGhostSample(rec, 2000, GHOST_LANE_LEFT, 250);
const mid = sampleGhostTimeline(rec, 500, { t: 0, carX: 0, score: 0, done: false });
assert.ok(Math.abs(mid.carX - 0.61) < 0.02, `interpolation position t=500 → ${mid.carX}`);
assert.equal(mid.score, 50);
const mid2 = sampleGhostTimeline(rec, 1500, { t: 0, carX: 0, score: 0, done: false });
assert.ok(Math.abs(mid2.carX - ((0.5 + GHOST_LANE_LEFT) / 2)) < 0.02);
assert.equal(mid2.score, 175);
const after = sampleGhostTimeline(rec, 5000, { t: 0, carX: 0, score: 0, done: false });
assert.equal(after.carX, GHOST_LANE_LEFT);
assert.equal(after.score, 250);
assert.equal(after.done, true);

const reuse = { t: 0, carX: 0, score: 0, done: false };
sampleGhostTimeline(rec, 1000, reuse);
assert.equal(reuse.score, 100);
sampleGhostTimeline(rec, 2000, reuse);
assert.equal(reuse.score, 250);

const hud = ghostHudState(180, rec, 1000, { t: 0, carX: 0, score: 0, done: false });
assert.equal(hud.delta, 80);
assert.equal(hud.label, '👻 +80');
assert.equal(hud.tone, 'ahead');

Object.defineProperty(globalThis, 'window', {
  value: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 },
  configurable: true,
});
const { Game } = await import('../js/game.js');
const { LEVELS } = await import('../js/data.js');

function makeCtx() {
  return new Proxy(
    {},
    {
      get(t, k) {
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
      },
      set() {
        return true;
      },
    }
  );
}
function makeCanvas() {
  return { getContext: () => makeCtx(), style: {}, width: 0, height: 0 };
}

{
  const live = new Game(makeCanvas(), {
    level: LEVELS[0],
    mode: 'auto',
    skinId: 'default',
    speedrun: true,
    effects: [],
    audio: {},
  });
  live.start();
  const dt = 1 / 60;
  for (let t = 0; t < 12 && live.running; t += dt) {
    for (const line of live.lines) {
      if (line.state !== 'pending' || line.hits.rear) continue;
      if (Math.abs(live.distance - line.dist) < 4) live.tap('rear');
    }
    live.update(dt);
  }
  assert.ok(live.replay.taps.length > 3, 'run enregistré pour le fantôme');
  const friend = {
    levelId: LEVELS[0].id,
    mode: 'auto',
    score: live.score,
    perfectCount: live.stats.perfects,
    comboMax: live.bestCombo,
    seed: live.replay.seed,
    timeMs: Math.round(live.time * 1000),
    carId: 'default',
    playerName: 'Ami',
    completed: !live.running,
    taps: live.replay.taps.slice(),
  };
  const packed = encodeReplay(friend);
  const back = decodeReplay(packed);
  assert.equal(back.ok, true);
  assert.equal(back.replay.taps.length, friend.taps.length);

  const ghost = new Game(makeCanvas(), {
    level: LEVELS[0],
    mode: 'auto',
    skinId: 'default',
    speedrun: true,
    training: true,
    replay: back.replay,
    effects: [],
    audio: {},
  });
  ghost.start();
  const tl = buildGhostTimeline(back.replay);
  pushGhostSample(tl, 0, ghost.carXFrac, 0);
  let guard = 0;
  while (ghost.running && guard++ < 60 * 40) {
    ghost.update(dt);
    pushGhostSample(tl, Math.round(ghost.time * 1000), ghost.carXFrac, ghost.score);
  }
  assert.ok(tl.samples.length > 10, 'timeline simulée');
  const halfT = Math.round((friend.timeMs || 1000) / 2);
  const sampled = sampleGhostTimeline(tl, halfT, { t: 0, carX: 0, score: 0, done: false });
  assert.ok(sampled.score >= 0);
  assert.ok(sampled.carX > 0.2 && sampled.carX < 0.95);
  const endSample = sampleGhostTimeline(tl, friend.timeMs + 50, { t: 0, carX: 0, score: 0, done: false });
  assert.ok(Math.abs(endSample.score - ghost.score) <= 5 || endSample.score === tl.samples.at(-1).score);

  const duelGame = new Game(makeCanvas(), {
    level: LEVELS[0],
    mode: 'auto',
    skinId: 'rouge',
    speedrun: true,
    ghostTimeline: tl,
    ghostName: 'Ami',
    effects: [],
    audio: {},
  });
  duelGame.start();
  duelGame.update(dt);
  duelGame.render();
  assert.ok(duelGame.ghostSample, 'échantillon fantôme préalloué');
  assert.equal(typeof duelGame.ghostSample.carX, 'number');
}

{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="btn-ghost-fight"'));
  assert.ok(html.includes('Affronter ce fantôme'));
  assert.ok(html.includes('Regarder le replay'));
  assert.ok(html.includes('id="btn-challenge-friend"'));
  assert.ok(html.includes('id="hud-ghost"'));
  assert.ok(html.includes('id="over-ghost"'));
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./js/ghost.js'"));
  assert.ok(sw.includes('roadtap-v119'));
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(cfg.includes("VERSION = '1.3.113'"));
}

console.log('OK - sprint 6 : défis fantômes, timeline, delta live, rétrocompat replay');
