import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { coinsForResult, firstClearBonus, perfectClearBonus, dailyChallenge, weeklyQuests, piloteTune } from '../js/core.js';
import { LEVELS, SKINS, SPECIAL_LEVELS, findLevelById } from '../js/data.js';

assert.equal(SKINS.length, 29);
assert.equal(LEVELS.length, 15);
assert.equal(SPECIAL_LEVELS.length, 5);

const rouge = SKINS.find((s) => s.id === 'rouge');
const supercar = SKINS.find((s) => s.id === 'supercar');
assert.ok(rouge.cost <= 500, 'premier unlock encore accessible');
assert.ok(supercar.cost >= rouge.cost * 40, 'courbe légendaire élargie');

const run = coinsForResult({ score: 1200, perfects: 12, goods: 2, passables: 0, misses: 0 }, LEVELS[0], true);
assert.ok(run > 0 && run < 350, `payout niveau 1 terminé trop haut: ${run}`);
assert.equal(firstClearBonus(LEVELS[0]), 72);
assert.equal(perfectClearBonus(LEVELS[0]), 110);

for (let i = 0; i < 30; i++) {
  const c = dailyChallenge(new Date(2026, 0, 1 + i));
  assert.ok(c.reward >= 40 && c.reward <= 350, `défi ${c.id} reward ${c.reward}`);
}
assert.ok(weeklyQuests(new Date(2026, 5, 1)).every((q) => q.reward <= 180));

const t11 = piloteTune(LEVELS[10]);
const t14 = piloteTune(LEVELS[13]);
assert.ok(LEVELS[10].speed > LEVELS[9].speed);
assert.ok(LEVELS[10].gapMin >= LEVELS[14].gapMin);
assert.ok(t11.grace > t14.grace);
assert.ok(t11.sameGap >= 680);

assert.ok(SPECIAL_LEVELS.every((l) => l.hideGuideLine === true));
assert.ok(LEVELS.every((l) => !l.hideGuideLine));
assert.equal(findLevelById(201).name, 'Instinct');
assert.equal(findLevelById(1).id, 1);

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.ok(html.includes('id="settings-advanced"'), 'accordéon Avancé');
assert.ok(html.includes('Compte &amp; Sauvegarde cloud') || html.includes('Compte & Sauvegarde cloud'));
assert.ok(html.includes('id="s-opt-vibrate"'));
assert.ok(html.includes('id="btn-set-sound"') && html.includes('id="btn-set-music"'));
const settings = html.slice(html.indexOf('id="screen-settings"'), html.indexOf('id="screen-achievements"'));
const advancedAt = settings.indexOf('id="settings-advanced"');
assert.ok(settings.indexOf('id="btn-set-sound"') < advancedAt, 'audio au premier niveau');
assert.ok(settings.indexOf('id="s-opt-vibrate"') < advancedAt, 'vibrations au premier niveau');
assert.ok(settings.indexOf('id="btn-calibrate"') > advancedAt, 'calibration dans Avancé');
assert.ok(settings.indexOf('id="s-opt-training"') > advancedAt, 'entraînement dans Avancé');

const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
assert.ok(gameSrc.includes('hideGuideLine'), 'renderer lit hideGuideLine');

console.log('OK - sprint 1 : économie, Pilote, Sans repère, Paramètres');
