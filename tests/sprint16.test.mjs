import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  soCloseProgress,
  bankBonus,
  canBankCombo,
  applyBank,
  loseUnbankedOnMiss,
  atRiskBonus,
  drawModifiers,
  drawDailyModifiers,
  dailyModifierSeed,
  MODIFIER_POOL,
  applyModifierWindows,
  modifierScoreAffecting,
  rollChest,
  CHEST_PITY_RUNS,
  CHEST_JACKPOT_CHANCE,
  isCloseCallHit,
  isCloseCallOvertake,
  closeCallBonus,
  retryRestartPlan,
  instantRetryReady,
  OVER_SHOW_DELAY_MS,
  pacingIntensity,
  pacingAverage,
  pacedInterval,
  BANK_COMBO_MIN,
} from '../js/retention.js';
import { mulberry32, maxPlausibleScore, rtdbScoreCap } from '../js/core.js';
import { LEVELS } from '../js/data.js';
import { encodeReplay, decodeReplay } from '../js/replay-codec.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const inputSrc = readFileSync(new URL('../js/input.js', import.meta.url), 'utf8');
const rules = readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.120'"), true);
assert.equal(sw.includes('roadtap-v126'), true);
assert.equal(version.version, '1.3.120');
assert.equal(ci.includes('node tests/sprint16.test.mjs'), true);
assert.ok(sw.includes("'./js/retention.js'"));

// --- 1. So Close ---
{
  const first = soCloseProgress(1200, 0);
  assert.equal(first.hidden, true);
  assert.equal(first.firstRun, true);
  const mid = soCloseProgress(940, 1000);
  assert.equal(mid.hidden, false);
  assert.equal(mid.pct, 94);
  assert.equal(mid.label, '94 % de ton record');
  assert.equal(mid.close, true);
  assert.equal(mid.hint, 'Si près ! Encore une ?');
  const far = soCloseProgress(500, 1000);
  assert.equal(far.pct, 50);
  assert.equal(far.close, false);
  assert.equal(far.hint, '');
  const beat = soCloseProgress(1100, 1000);
  assert.equal(beat.beat, true);
  assert.ok(html.includes('id="over-soclose"'));
  assert.ok(html.includes('id="over-soclose-fill"'));
}

// --- 2. Bank combo ---
{
  assert.equal(canBankCombo(9), false);
  assert.equal(canBankCombo(BANK_COMBO_MIN), true);
  assert.equal(bankBonus(10), 120);
  assert.equal(bankBonus(10, { mul: 1.25 }), 150);
  assert.equal(atRiskBonus(8), 0);
  assert.equal(atRiskBonus(12), 144);
  const st = { combo: 12, score: 500, banked: 0 };
  const banked = applyBank(st);
  assert.equal(banked.ok, true);
  assert.equal(banked.bonus, 144);
  assert.equal(st.combo, 0);
  assert.equal(st.score, 644);
  const missState = { combo: 15, atRisk: 180, bankMul: 1 };
  const lost = loseUnbankedOnMiss(missState);
  assert.equal(lost, 180);
  assert.equal(missState.combo, 0);
  const cap = maxPlausibleScore(LEVELS[0], { lines: LEVELS[0].lines });
  const worstBank = bankBonus(40) * 4 + closeCallBonus() * 40;
  assert.ok(cap + worstBank <= rtdbScoreCap(LEVELS[0].lines) + cap, 'bonus reste dans une marge honnête');
  assert.ok(bankBonus(40) * 6 < rtdbScoreCap(20), 'encaissements sous le plafond RTDB lines*1600');
  assert.ok(rules.includes('* 1600'), 'règles RTDB inchangées : lines * 1600');
  const packed = encodeReplay({
    levelId: 1, mode: 'auto', score: 800, seed: 1, timeMs: 9000, completed: true,
    taps: [{ a: 'rear', t: 400 }, { a: 'bank', bank: 1, t: 800 }],
  });
  const decoded = decodeReplay(packed);
  assert.equal(decoded.ok, true);
  assert.equal(decoded.replay.taps[1].a, 'bank');
  assert.ok(gameSrc.includes('bankCombo'));
  assert.ok(html.includes('id="btn-bank-combo"'));
  assert.ok(html.includes('id="hud-bank"'));
}

// --- 3. Modifiers ---
{
  assert.equal(MODIFIER_POOL.length >= 8, true);
  const a = drawDailyModifiers('2026-12-29');
  const b = drawDailyModifiers('2026-12-29');
  const c = drawDailyModifiers('2026-12-30');
  assert.deepEqual(a.map((m) => m.id), b.map((m) => m.id));
  assert.equal(a.length, 3);
  assert.notDeepEqual(a.map((m) => m.id), c.map((m) => m.id));
  assert.equal(dailyModifierSeed('2026-12-29'), dailyModifierSeed('2026-12-29'));
  const seeded = drawModifiers(42, 3);
  assert.equal(seeded.length, 3);
  const w = applyModifierWindows({ perfect: 45, good: 100, passable: 160 }, 'perfect15');
  assert.equal(w.perfect, 52);
  assert.equal(modifierScoreAffecting('coins2'), false);
  assert.equal(modifierScoreAffecting('perfect15'), true);
  assert.ok(html.includes('id="mod-picker"'));
  assert.ok(sessionSrc.includes("picker.classList.add('active')"));
  assert.ok(html.includes('Passer — course classée'));
  assert.ok(html.includes('id="hud-mod"'));
  assert.ok(html.includes('id="s-opt-modsoff"'));
  assert.ok(html.includes('id="s-opt-bankoff"'));
}

// --- 4. Chests ---
{
  let chests = 0;
  let jackpots = 0;
  const rand = mulberry32(123456);
  for (let i = 0; i < 4000; i++) {
    const r = rollChest(rand, 0);
    if (r.awarded) {
      chests++;
      if (r.jackpot) jackpots++;
      assert.ok(r.coins > 0);
    }
  }
  const chestRate = chests / 4000;
  assert.ok(chestRate > 0.16 && chestRate < 0.30, `taux coffre ${chestRate}`);
  const jackRate = jackpots / Math.max(1, chests);
  assert.ok(jackRate > 0.02 && jackRate < 0.09, `jackpot parmi coffres ${jackRate} (cible ~${CHEST_JACKPOT_CHANCE})`);
  const pity = rollChest(() => 0.99, CHEST_PITY_RUNS);
  assert.equal(pity.awarded, true);
  assert.equal(pity.forced, true);
  assert.equal(pity.pity, 0);
  const miss = rollChest(() => 0.99, 0);
  assert.equal(miss.awarded, false);
  assert.equal(miss.pity, 1);
  assert.ok(html.includes('id="over-chest"'));
}

// --- 5. Close call ---
{
  assert.equal(isCloseCallHit(10, { perfect: 45 }), true);
  assert.equal(isCloseCallHit(22, { perfect: 45 }), true);
  assert.equal(isCloseCallHit(30, { perfect: 45 }), false);
  assert.equal(isCloseCallHit(50, { perfect: 45 }), false);
  assert.equal(isCloseCallOvertake(0.2), true);
  assert.equal(isCloseCallOvertake(0.38), true);
  assert.equal(isCloseCallOvertake(0.8), false);
  assert.equal(closeCallBonus(), 18);
  assert.equal(closeCallBonus({ mul: 1.3 }), 23);
  assert.ok(gameSrc.includes('SERRÉ'));
  assert.ok(gameSrc.includes('closeCallOn'));
}

// --- 6. Instant retry ---
{
  const plan = retryRestartPlan();
  assert.equal(plan.waitMs, 0);
  assert.equal(plan.blocksOnCountUp, false);
  assert.equal(OVER_SHOW_DELAY_MS, 0);
  assert.equal(instantRetryReady({ waitedMs: 0, animating: true }), true);
  assert.equal(sessionSrc.includes('}, 650)'), false);
  assert.ok(sessionSrc.includes('OVER_SHOW_DELAY_MS'));
  assert.ok(sessionSrc.includes('skipOverAnims'));
  assert.ok(inputSrc.includes("e.code === 'Space'"));
  assert.ok(inputSrc.includes("screen-over"));
  const t0 = Date.now();
  assert.equal(instantRetryReady({ waitedMs: 0, animating: true }), true);
  assert.ok(Date.now() - t0 < 1000, 'le retry ne doit pas attendre les animations');
}

// --- 7. Pacing ---
{
  const a = [];
  const b = [];
  for (let i = 0; i <= 20; i++) {
    a.push(pacingIntensity(i / 20));
    b.push(pacingIntensity(i / 20));
  }
  assert.deepEqual(a, b);
  assert.ok(pacingIntensity(0.1) < pacingIntensity(0.3));
  assert.ok(pacingIntensity(0.42) < pacingIntensity(0.6));
  assert.ok(pacingIntensity(0.9) > pacingIntensity(0.75));
  const avg = pacingAverage(80);
  assert.ok(avg > 0.9 && avg < 1.2, `intensité moyenne ${avg} proche de 1`);
  assert.ok(pacedInterval(2, 2) < pacedInterval(2, 1));
  assert.ok(gameSrc.includes('pacingIntensity'));
  assert.ok(gameSrc.includes('PACING_FLAG'));
}

console.log('OK - sprint 16 : So Close, encaissement, mods, coffres, serré, retry, pacing, version 1.3.120');
