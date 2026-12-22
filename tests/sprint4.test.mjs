import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  FEVER_MAX,
  FEVER_DURATION_MS,
  FEVER_MULT,
  FEVER_GAIN_PERFECT,
  FEVER_GAIN_GOOD,
  FEVER_DECAY_MISS,
  createFever,
  resetFever,
  feverMultiplier,
  applyFeverScore,
  applyFeverEvent,
  tickFever,
} from '../js/fever.js';
import { coinsForResult, maxPlausibleScore, pointsFor } from '../js/core.js';
import { LEVELS } from '../js/data.js';

assert.equal(FEVER_DURATION_MS, 7500);
assert.equal(FEVER_MULT, 1.5);
assert.equal(FEVER_GAIN_PERFECT, 14);
assert.equal(FEVER_GAIN_GOOD, 4);
assert.equal(FEVER_DECAY_MISS, 18);

{
  const f = createFever();
  assert.equal(f.gauge, 0);
  assert.equal(f.active, false);
  assert.equal(feverMultiplier(f), 1);
}

{
  const f = createFever();
  applyFeverEvent(f, 'perfect');
  assert.equal(f.gauge, 14, 'PARFAIT +14');
  applyFeverEvent(f, 'good');
  assert.equal(f.gauge, 18, 'BIEN +4');
  applyFeverEvent(f, 'passable');
  assert.equal(f.gauge, 18, 'OK ne charge pas la jauge');
  applyFeverEvent(f, 'miss');
  assert.equal(f.gauge, 0, 'RATÉ −18, plancher 0');
}

{
  const f = createFever();
  for (let i = 0; i < 7; i++) applyFeverEvent(f, 'perfect');
  assert.equal(f.gauge, 98);
  assert.equal(f.active, false);
  applyFeverEvent(f, 'perfect');
  assert.equal(f.gauge, FEVER_MAX);
  assert.equal(f.active, true, '100 % déclenche MODE FEVER');
  assert.equal(f.justTriggered, true);
  assert.equal(f.remainingMs, FEVER_DURATION_MS);
  assert.equal(feverMultiplier(f), 1.5);
  assert.equal(applyFeverScore(100, f), 150);
}

{
  const f = createFever();
  for (let i = 0; i < 8; i++) applyFeverEvent(f, 'perfect');
  const before = f.gauge;
  applyFeverEvent(f, 'perfect');
  assert.equal(f.gauge, before, 'pendant le Fever la jauge ne se recharge pas');
  tickFever(f, 3750);
  assert.ok(Math.abs(f.gauge - 50) < 1e-6, 'drain linéaire à mi-parcours');
  assert.equal(f.active, true);
  tickFever(f, 3750);
  assert.equal(f.active, false, 'fin du Fever à 7,5 s');
  assert.equal(f.gauge, 0);
  assert.equal(feverMultiplier(f), 1);
}

{
  const f = createFever();
  applyFeverEvent(f, 'perfect');
  applyFeverEvent(f, 'perfect');
  resetFever(f);
  assert.equal(f.gauge, 0);
  assert.equal(f.active, false);
  assert.equal(f.remainingMs, 0);
}

{
  const f = createFever();
  applyFeverEvent(f, 'miss');
  assert.equal(f.gauge, 0, 'jauge jamais négative');
  tickFever(f, NaN);
  assert.equal(f.gauge, 0);
}

{
  // Économie v1.3.105 : les pièces restent calculées sur le score de base (sans ×1.5)
  const base = { score: 1200, perfects: 12, goods: 2, passables: 0, misses: 0 };
  const fevered = { ...base, score: 1800, baseScore: 1200 };
  assert.equal(
    coinsForResult({ ...fevered, score: fevered.baseScore }, LEVELS[0], true),
    coinsForResult(base, LEVELS[0], true),
    'payout pièces inchangé si on passe le score de base'
  );
  const cap = maxPlausibleScore(LEVELS[0], { lines: 10 });
  assert.ok(cap >= pointsFor('perfect', 40) * 1.5, 'plafond de score couvre le bonus Fever ×1.5');
}

{
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const settings = html.slice(html.indexOf('id="screen-settings"'), html.indexOf('id="screen-achievements"'));
  const advancedAt = settings.indexOf('id="settings-advanced"');
  assert.ok(html.includes('id="hud-fever"'), 'jauge Fever dans le HUD');
  assert.ok(html.includes('id="s-opt-reducefx"'), 'toggle Effets visuels réduits');
  assert.ok(settings.indexOf('id="s-opt-reducefx"') > advancedAt, 'toggle dans Avancé');
  assert.ok(html.includes('Effets visuels réduits'));
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'./js/fever.js'"), 'fever.js dans le cache SW');
  assert.ok(sw.includes("roadtap-v118"));
  const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
  assert.ok(cfg.includes("VERSION = '1.3.112'"));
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
  const game = new Game(canvas, { level: LEVELS[0], mode: 'auto', skinId: 'default', effects: [], audio: {}, access: {} });
  game.start();
  assert.equal(game.fever.gauge, 0, 'reset au start');
  for (let i = 0; i < 8; i++) {
    const line = game.lines.find((l) => l.state === 'pending' && !l.hits.rear);
    assert.ok(line, 'ligne pending');
    game.distance = line.dist;
    game.tap('rear');
  }
  assert.equal(game.fever.active, true, '8 PARFAIT déclenchent le Fever');
  const before = game.score;
  const line = game.lines.find((l) => l.state === 'pending' && !l.hits.rear);
  game.distance = line.dist;
  game.tap('rear');
  const gained = game.score - before;
  assert.ok(game.score > game.baseScore, 'score affiché > score de base pendant Fever');
  assert.equal(gained, Math.round(pointsFor('perfect', game.combo - 1) * 1.5), 'hit Fever = points ×1.5');
  game.start();
  assert.equal(game.fever.active, false);
  assert.equal(game.fever.gauge, 0, 'retry/start remet la jauge à 0');
  assert.equal(game.baseScore, 0);
}

console.log('OK - sprint 4 : Mode Fever, juice, accessibilité, version 1.3.112');
