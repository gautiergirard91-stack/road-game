import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPECIAL_LEVELS } from '../js/data.js';
import { maxPlausibleScore, scoreIsPlausible, rtdbScoreCap, RTDB_SCORE_PER_LINE } from '../js/core.js';

Object.defineProperty(globalThis, 'window', {
  value: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 },
  configurable: true,
});

const { Game } = await import('../js/game.js');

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

function playPerfect(level, mode) {
  let end = null;
  const game = new Game(makeCanvas(), {
    level,
    mode,
    skinId: 'default',
    effects: [],
    audio: {},
    speedrun: true,
    training: true,
    onEnd: (stats) => {
      end = stats;
    },
    onThreshold: () => {
      game.pendingContinue = false;
      game.paused = false;
    },
  });
  game.start();
  const dt = 1 / 120;
  const axles = mode === 'auto' ? ['rear'] : ['front', 'rear'];
  for (let t = 0; t < 240 && game.running; t += dt) {
    for (const axle of axles) {
      let best = null;
      let bestAd = Infinity;
      for (const line of game.lines) {
        if (line.state !== 'pending' || line.hits[axle]) continue;
        const ad = Math.abs(game.distance - line.dist + game.axleDelta(axle));
        if (ad < bestAd) {
          bestAd = ad;
          best = line;
        }
      }
      const winPx = (game.effSpeed * 20) / 1000;
      if (best && bestAd <= Math.max(6, winPx)) game.tap(axle, true);
    }
    game.update(dt);
  }
  return { game, end };
}

assert.equal(RTDB_SCORE_PER_LINE, 1600);
assert.equal(rtdbScoreCap(28), 44800);

const doubleVue = SPECIAL_LEVELS.find((l) => l.id === 202);
assert.equal(doubleVue.name, 'Double vue');
assert.equal(doubleVue.diff, 'permisA');
assert.equal(doubleVue.lines, 28);
assert.equal(doubleVue.hideGuideLine, true);

{
  const { game, end } = playPerfect(doubleVue, 'permisA');
  assert.ok(end && end.completed, 'Double vue full perfect doit terminer');
  assert.equal(end.misses, 0);
  assert.ok(game.lines.length > doubleVue.lines, 'pDouble ajoute des lignes au-delà de level.lines');
  assert.ok(end.score > doubleVue.lines * 600, `score ${end.score} doit dépasser l’ancien plafond lines*600`);
  assert.ok(end.score <= rtdbScoreCap(doubleVue.lines), `score ${end.score} doit tenir dans lines*1600`);
  assert.equal(scoreIsPlausible(doubleVue, end), true, 'le plafond client doit accepter un full perfect Double vue');
  assert.ok(end.score <= maxPlausibleScore(doubleVue, end));
  assert.ok(end.timeMs >= doubleVue.lines * 400, 'le temps Double vue respecte timeMs >= lines*400');
  assert.ok(end.timeMs >= 1000 && end.timeMs <= 3600000);

  const payload = {
    pseudo: 'Pilote',
    uid: 'uid-dv',
    score: end.score,
    level: doubleVue.name,
    levelId: doubleVue.id,
    mode: 'permisA',
    date: Date.now(),
    lines: doubleVue.lines,
    misses: end.misses || 0,
    avgMs: 8,
    biasMs: 0,
  };
  assert.ok(payload.score <= payload.lines * 1600);
  assert.ok(payload.lines >= 1 && payload.lines <= 10000);
  assert.equal(payload.level, 'Double vue');
  assert.equal(payload.mode, 'permisA');
}

{
  const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules;
  const wS = rules.scores.$mode.$id['.write'];
  const wR = rules.speedrun.$level.$id['.write'];
  const wSeason = rules.seasons.$week.$mode.$id['.write'];
  const wDaily = rules.dailyLeaderboard.$day.$id['.write'];
  for (const w of [wS, wR, wSeason, wDaily]) {
    assert.ok(w.includes('* 1600'), 'règle score <= lines * 1600');
    assert.equal(w.includes('* 600'), false, 'ancien plafond 600 retiré');
  }
  assert.ok(wR.includes("newData.child('timeMs').val() >= newData.child('lines').val() * 400"));
}

{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="modal-timing"'));
  assert.ok(html.includes('id="modal-timing-title"'));
  assert.ok(html.includes('id="btn-timing-close"'));
  assert.ok(html.includes('id="btn-help-timing"'));
  assert.ok(html.includes('id="btn-hud-help"'));
  assert.ok(html.includes('<svg viewBox="0 0 320 200"'));
  assert.ok(html.includes('Trop tôt') && html.includes('0 ms') && html.includes('Trop tard'));
  assert.ok(html.includes('symétrique'));
  assert.ok(html.includes('tic » audio joue à −45 ms'));
  assert.ok(html.includes('id="rp-progress"'));
  assert.ok(html.includes('id="replay-input"'));
  assert.ok(html.includes('id="btn-rp-speed"'));
}

{
  const rp = readFileSync(new URL('../js/replay-share.js', import.meta.url), 'utf8');
  assert.ok(rp.includes('0.25, 0.5, 1, 2') || rp.includes('[0.25, 0.5, 1, 2]'));
  assert.ok(rp.includes('seekReplay'));
  assert.ok(rp.includes('replayScrubbing'));
  assert.ok(rp.includes('0,25×') && rp.includes('0,5×'));
  const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.ok(gameSrc.includes('seekReplay(targetMs)'));
  assert.ok(gameSrc.includes('lastReplayInput'));
}

{
  const { game, end } = playPerfect(doubleVue, 'permisA');
  const replay = {
    taps: (game.replay.taps || []).map((t) => ({ ...t })),
    timeMs: end.timeMs,
    mode: 'permisA',
    rhythm: game.replay.rhythm === 1 ? 1 : 0,
  };
  const player = new Game(makeCanvas(), {
    level: doubleVue,
    mode: 'permisA',
    skinId: 'default',
    effects: [],
    audio: {},
    speedrun: true,
    replay,
    onEnd: () => {},
  });
  player.start();
  const dt = 1 / 60;
  for (let i = 0; i < 180 && player.running; i++) player.update(dt);
  const midScore = player.score;
  const midTime = player.time;
  assert.ok(midTime > 1, 'replay a avancé');
  player.seekReplay(400);
  assert.ok(player.time * 1000 <= 450, 'seek recule près de 400 ms');
  const scoreAt400 = player.score;
  player.seekReplay(midTime * 1000);
  assert.ok(Math.abs(player.time - midTime) < 0.05, 'seek avant retrouve le même instant');
  assert.equal(player.score, midScore, 'seek déterministe : même score au même instant');
  player.seekReplay(400);
  assert.equal(player.score, scoreAt400, 'seek arrière déterministe');
}

{
  const audioSrc = readFileSync(new URL('../js/audio.js', import.meta.url), 'utf8');
  assert.ok(audioSrc.includes('export function startMenuMusic'));
  assert.ok(audioSrc.includes('export function fadeOutMenuMusic'));
  assert.ok(audioSrc.includes('export function fadeInMenuMusic'));
  assert.ok(audioSrc.includes('export function armMenuMusicUnlock'));
  assert.ok(audioSrc.includes("document.hidden"));
  const mainSrc = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  assert.ok(mainSrc.includes('startMenuMusic'));
  assert.ok(mainSrc.includes('armMenuMusicUnlock'));
  const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
  assert.ok(sessionSrc.includes('submitScore'));
  assert.ok(sessionSrc.includes('Double vue') || sessionSrc.includes('linesCount'));
}

console.log('OK - sprint 9 : Double vue RTDB, guide 0 ms, musique menu, replay');
