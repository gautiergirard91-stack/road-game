import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  utcDayKey,
  utcDayOffset,
  formatUtcCountdown,
  generateDailyTrack,
  dailyLevelForDate,
  dailyPattern,
  dailyTrackFingerprint,
  emptyDailyState,
  completeDailyTrack,
  claimDailyReward,
  recordDailyScore,
  DAILY_REWARD,
  DAILY_LEVEL_ID,
} from '../js/daily.js';
import { findLevelById } from '../js/data.js';
import { buildPattern } from '../js/core.js';

assert.equal(DAILY_REWARD, 120);
assert.equal(DAILY_LEVEL_ID, 800);
assert.equal(utcDayKey(new Date(Date.UTC(2026, 11, 22, 23, 59, 59))), '2026-12-22');
assert.equal(utcDayKey(new Date(Date.UTC(2026, 11, 23, 0, 0, 0))), '2026-12-23');
assert.equal(utcDayOffset('2026-12-22', -1), '2026-12-21');
assert.equal(utcDayOffset('2026-01-01', -1), '2025-12-31');

{
  const noon = new Date(Date.UTC(2026, 11, 22, 12, 0, 0));
  assert.equal(formatUtcCountdown(noon), '12:00:00');
  const almost = new Date(Date.UTC(2026, 11, 22, 23, 59, 59));
  assert.equal(formatUtcCountdown(almost), '00:00:01');
}

{
  const a = generateDailyTrack('2026-12-22');
  const b = generateDailyTrack('2026-12-22');
  assert.deepEqual(a, b, 'même date UTC = même config');
  const pa = dailyPattern('2026-12-22');
  const pb = dailyPattern('2026-12-22');
  assert.deepEqual(pa, pb, 'même date UTC = même séquence de lignes');
  const level = dailyLevelForDate('2026-12-22');
  assert.equal(level.id, 800);
  assert.equal(level.daily, true);
  assert.equal(level.seed, a.seed);
  assert.deepEqual(buildPattern(level, level.seed, level.diff), pa);
}

{
  const fingerprints = new Set();
  const sequences = new Set();
  for (let i = 0; i < 14; i++) {
    const day = utcDayOffset('2026-12-01', i);
    fingerprints.add(dailyTrackFingerprint(generateDailyTrack(day)));
    sequences.add(JSON.stringify(dailyPattern(day)));
  }
  assert.ok(fingerprints.size >= 10, 'des dates différentes produisent des configs différentes');
  assert.ok(sequences.size >= 10, 'des dates différentes produisent des séquences différentes');
  assert.notEqual(
    dailyTrackFingerprint(generateDailyTrack('2026-12-22')),
    dailyTrackFingerprint(generateDailyTrack('2026-12-23')),
  );
}

{
  let s = emptyDailyState();
  const d1 = completeDailyTrack(s, '2026-12-20', 900);
  assert.equal(d1.streak, 1);
  assert.equal(d1.reward, 120);
  assert.equal(d1.state.lastCompletedDate, '2026-12-20');
  assert.equal(d1.state.rewardClaimedDate, '2026-12-20');
  assert.equal(d1.state.todayBestScore, 900);

  const again = completeDailyTrack(d1.state, '2026-12-20', 950);
  assert.equal(again.alreadyCompleted, true, 'même jour = idempotent');
  assert.equal(again.streak, 1);
  assert.equal(again.reward, 0, 'récompense une seule fois par date UTC');
  assert.equal(again.state.todayBestScore, 950);

  const d2 = completeDailyTrack(again.state, '2026-12-21', 800);
  assert.equal(d2.streak, 2, 'jour consécutif incrémente la série');
  assert.equal(d2.reward, 120);
  assert.equal(d2.state.bestStreak, 2);

  const missed = completeDailyTrack(d2.state, '2026-12-23', 700);
  assert.equal(missed.streak, 1, 'jour manqué remet la série à 1');
  assert.equal(missed.reward, 120);
  assert.equal(missed.state.bestStreak, 2);
}

{
  let s = emptyDailyState();
  const first = claimDailyReward(s, '2026-12-22');
  assert.equal(first.granted, 120);
  const second = claimDailyReward(first.state, '2026-12-22');
  assert.equal(second.granted, 0);
  const scored = recordDailyScore(second.state, '2026-12-22', 400);
  assert.equal(scored.todayBestScore, 400);
  const nextDay = recordDailyScore(scored, '2026-12-23', 10);
  assert.equal(nextDay.todayBestScore, 10, 'le record du jour se réinitialise au changement de date UTC');
}

{
  const stub = findLevelById(800);
  assert.ok(stub && stub.daily);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="daily-track-card"'), 'carte Course du Jour sur l’accueil');
  assert.ok(html.includes('id="btn-daily-play"'));
  assert.ok(html.includes('id="screen-daily-lb"'), 'vue Classement du Jour');
  assert.ok(html.includes('id="btn-daily"'), 'Défi du jour conservé');
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./js/daily.js'"));
  assert.ok(sw.includes('roadtap-v117'));
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(cfg.includes("VERSION = '1.3.111'"));
  const rules = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8'));
  const write = rules.rules.dailyLeaderboard.$day.$id['.write'];
  assert.ok(write.includes('!data.exists()'));
  assert.ok(write.includes('auth.uid'));
  assert.ok(write.includes("['pseudo','score','level','mode','date','lines','day']"));
}

{
  const mem = {};
  globalThis.localStorage = {
    getItem: (k) => (k in mem ? mem[k] : null),
    setItem: (k, v) => { mem[k] = String(v); },
    removeItem: (k) => { delete mem[k]; },
  };
  const store = await import('../js/store.js');
  store.load();
  assert.equal(store.getDaily().streak, 0);
  store.noteDailyScore(321);
  assert.equal(store.getDaily().todayBestScore, 321);
  const before = store.getWallet('auto');
  const fin = store.finishDailyTrack(500);
  assert.equal(fin.reward, 120);
  assert.equal(store.getWallet('auto'), before + 120);
  const fin2 = store.finishDailyTrack(510);
  assert.equal(fin2.reward, 0);
  assert.equal(store.getWallet('auto'), before + 120);
}

{
  Object.defineProperty(globalThis, 'window', {
    value: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 },
    configurable: true,
  });
  const { Game } = await import('../js/game.js');
  function makeCtx() {
    return new Proxy({}, {
      get(t, k) {
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        return () => {};
      },
      set() { return true; },
    });
  }
  const canvas = { getContext: () => makeCtx(), style: {}, width: 0, height: 0 };
  const level = dailyLevelForDate('2026-12-22');
  const g1 = new Game(canvas, { level, mode: level.diff, skinId: 'default', effects: [], audio: {}, access: {} });
  const g2 = new Game(canvas, { level, mode: level.diff, skinId: 'default', effects: [], audio: {}, access: {} });
  g1.start();
  g2.start();
  const sig = (g) => JSON.stringify(g.lines.map((l) => [l.type, l.dist, l.axle]));
  assert.equal(sig(g1), sig(g2), 'deux runs Course du Jour même date = mêmes lignes');
  assert.equal(g1.fever.gauge, 0, 'Fever compatible (reset au start)');
}

console.log('OK - sprint 5 : Course du Jour mondiale, série, récompense, version 1.3.111');
