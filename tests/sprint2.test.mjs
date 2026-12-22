import assert from 'node:assert/strict';
import { encodeReplay, decodeReplay, extractPayload, buildReplayUrl, runToSharePayload, readReplayFromLocation } from '../js/replay-codec.js';
import { THEMES, LEVELS } from '../js/data.js';
import { initScenery, recycleScenery, updateAmbient, drawEnrichedBackground, drawRails, scenerySnapshotFinite, activeEasterEggs } from '../js/scenery.js';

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
assert.ok(payload.length > 20, 'payload non vide');
assert.ok(payload.length < 400, `payload trop long pour un run court: ${payload.length}`);
assert.match(payload, /^[A-Za-z0-9_-]+$/);

const decoded = decodeReplay(payload);
assert.equal(decoded.ok, true);
assert.equal(decoded.replay.levelId, 4);
assert.equal(decoded.replay.mode, 'auto');
assert.equal(decoded.replay.score, 1280);
assert.equal(decoded.replay.perfectCount, 18);
assert.equal(decoded.replay.comboMax, 9);
assert.equal(decoded.replay.seed, 424242);
assert.equal(decoded.replay.carId, 'rouge');
assert.equal(decoded.replay.playerName, 'Gautier');
assert.equal(decoded.replay.taps.length, sample.taps.length);
assert.equal(decoded.replay.taps[0].t, 420);
assert.equal(decoded.replay.taps[3].miss, 1);
assert.equal(decoded.replay.taps[4].lane, 'left');
assert.ok(Math.abs(decoded.replay.taps[0].x - 0.51) < 0.01);

const round = decodeReplay(encodeReplay(decoded.replay));
assert.equal(round.ok, true);
assert.equal(round.replay.taps.length, decoded.replay.taps.length);
assert.equal(round.replay.score, 1280);

assert.equal(decodeReplay('').ok, false);
assert.equal(decodeReplay('%%%not-base64%%%').ok, false);
assert.equal(decodeReplay('aaaa').ok, false);
assert.equal(decodeReplay(payload.slice(0, 8)).ok, false);

assert.equal(extractPayload(`https://roadtap.uk/?replay=${payload}`), payload);
assert.equal(extractPayload(`#replay=${payload}`), payload);
assert.equal(readReplayFromLocation({ search: `?replay=${payload}`, hash: '' }).present, true);
assert.equal(readReplayFromLocation({ search: '', hash: `#replay=${payload}` }).payload, payload);
assert.equal(readReplayFromLocation({ search: '', hash: '' }).present, false);

const shortUrl = buildReplayUrl(payload, 'https://roadtap.uk');
assert.ok(shortUrl.startsWith('https://roadtap.uk/?replay='));
const longPayload = 'A'.repeat(1900);
assert.ok(buildReplayUrl(longPayload, 'https://roadtap.uk').includes('#replay='));
assert.equal(runToSharePayload(sample), payload);

function makeCtx() {
  const calls = [];
  return new Proxy(
    { calls },
    {
      get(t, k) {
        if (k === 'calls') return calls;
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return (...args) => {
          calls.push([k, ...args]);
          for (const a of args) {
            if (typeof a === 'number' && !Number.isFinite(a)) throw new Error(`NaN dans ${String(k)}`);
          }
        };
      },
      set() { return true; },
    }
  );
}

for (const theme of Object.values(THEMES)) {
  const ctx = makeCtx();
  const game = {
    ctx,
    w: 390,
    h: 844,
    roadX: 55,
    roadW: 280,
    distance: 0,
    time: 0,
    theme,
    level: LEVELS[0],
    access: {},
  };
  initScenery(game);
  assert.equal(scenerySnapshotFinite(game), true, `init ${theme.id}`);
  for (let i = 0; i < 90; i++) {
    game.time += 1 / 60;
    game.distance += 8;
    recycleScenery(game);
    updateAmbient(game, 1 / 60);
    drawEnrichedBackground(game);
    drawRails(game);
  }
  assert.equal(scenerySnapshotFinite(game), true, `après scroll ${theme.id}`);
  game.distance = 1700;
  const eggs = activeEasterEggs(game);
  assert.ok(Array.isArray(eggs));
  drawEnrichedBackground(game);
}

{
  const snow = { ...LEVELS[9], theme: 'neige' };
  const game = { ctx: makeCtx(), w: 390, h: 844, roadX: 55, roadW: 280, distance: 1000, time: 2, theme: THEMES.neige, level: snow, access: {} };
  initScenery(game);
  assert.ok(activeEasterEggs(game).includes('snowman'));
}
{
  const game = { ctx: makeCtx(), w: 390, h: 844, roadX: 55, roadW: 280, distance: 1800, time: 2, theme: THEMES.nuit, level: LEVELS[7], access: {} };
  initScenery(game);
  assert.ok(activeEasterEggs(game).includes('ufo'));
}

console.log('OK - sprint 2 : replays partageables, décor, easter eggs');
