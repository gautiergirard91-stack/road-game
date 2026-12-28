import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  renderGarageRoadPreview,
  garagePreviewLayout,
  garagePreviewRoadScroll,
  garagePreviewTrailYs,
  garagePreviewShouldAnimate,
  stepPreviewAnims,
  liveTrailBadgeLabel,
  trailChipActive,
} from '../js/game.js';
import { findSkin, findTrail, THEMES } from '../js/data.js';
import { resolveQuickPlayLevel, levelIsPlayable } from '../js/core.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const shopSrc = readFileSync(new URL('../js/ui-shop.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.119'"), true);
assert.equal(sw.includes('roadtap-v125'), true);
assert.equal(version.version, '1.3.119');
assert.equal(ci.includes('node tests/sprint15.test.mjs'), true);

const skin = findSkin('default');
const layout = garagePreviewLayout(skin, 320, 160);
const shadowGap = layout.shadowY - layout.carRearY;
assert.ok(shadowGap > 2 && shadowGap < 16, `ombre collée au pare-chocs, pas détachée (${shadowGap.toFixed(1)} px)`);
assert.ok(layout.shadowY - layout.shadowRy <= layout.carRearY + 4, 'le haut de l’ombre touche le pare-chocs');
assert.ok(!gameSrc.includes('bodyH * 0.42'), 'plus de décalage d’ombre en fraction de caisse');

const ys0 = garagePreviewTrailYs(layout.carRearY, 0, false);
const ys1 = garagePreviewTrailYs(layout.carRearY, 0.1, false);
assert.equal(ys0.length, 12);
assert.ok(ys0.every((y) => y > layout.carRearY + 4), 'particules derrière la voiture');
assert.ok(ys0.some((y, i) => Math.abs(y - ys1[i]) > 0.5), 'les particules avancent entre deux ticks');
assert.notEqual(garagePreviewRoadScroll(0.2, false), garagePreviewRoadScroll(1.3, false));
assert.equal(garagePreviewRoadScroll(2, true), 0);
const frozenA = garagePreviewTrailYs(layout.carRearY, 0.2, true);
const frozenB = garagePreviewTrailYs(layout.carRearY, 4, true);
assert.deepEqual(frozenA, frozenB);

assert.equal(liveTrailBadgeLabel(findTrail('none')), '');
assert.equal(liveTrailBadgeLabel(findTrail('gold')), 'Traînée Supporter');
assert.equal(liveTrailBadgeLabel(findTrail('neon_cyan')), 'Pack traînées');
assert.equal(trailChipActive('none', 'none'), true);
assert.equal(trailChipActive('gold', 'none'), false);
assert.equal(trailChipActive('gold', 'gold'), true);
assert.equal(trailChipActive('none', 'gold'), false);
assert.ok(shopSrc.includes('trailChipActive'));
assert.ok(shopSrc.includes('liveTrailBadgeLabel'));
assert.ok(shopSrc.includes('setPreviewTheme'));
assert.ok(shopSrc.includes('setPreviewEffect'));
assert.ok(shopSrc.includes("theme: getPreviewThemeId()"));
assert.ok(shopSrc.includes("effect: getPreviewEffectId()"));

function recordingCtx(ops) {
  return new Proxy({}, {
    get(_t, k) {
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') {
        return () => ({ addColorStop(off, color) { ops.push(['stop', off, color]); } });
      }
      return (...args) => { ops.push([k, ...args]); };
    },
    set(_t, k, v) {
      ops.push(['set', k, v]);
      return true;
    },
  });
}

function paint(opts) {
  const ops = [];
  const canvas = { getContext: () => recordingCtx(ops), style: {}, width: 0, height: 0 };
  renderGarageRoadPreview(canvas, { w: 320, h: 160, skin, ...opts });
  return ops;
}

const gold = paint({ trail: findTrail('gold'), t: 0.4, reducedMotion: false, theme: 'neon', effect: 'rain' });
const arcs = gold.filter((o) => o[0] === 'arc' && o[2] > layout.carRearY);
assert.ok(arcs.length >= 8, 'la traînée Or émet des particules derrière la voiture');
const ellipses = gold.filter((o) => o[0] === 'ellipse' && o[3] > 12);
assert.ok(ellipses.length >= 1, 'ombre portée dessinée');
const bob = Math.sin(0.4 * 3) * 1.4;
assert.ok(Math.abs(ellipses[0][2] - (layout.shadowY + bob)) < 1.5, 'ombre au bon Y');
assert.ok(gold.some((o) => o[0] === 'stop' && o[2] === THEMES.neon.skyTop), 'thème néon appliqué au ciel');
assert.ok(gold.some((o) => o[0] === 'set' && o[1] === 'strokeStyle' && String(o[2]).includes('130, 180, 255')), 'pluie visible');

const still = paint({ trail: findTrail('gold'), t: 0, reducedMotion: false });
const later = paint({ trail: findTrail('gold'), t: 0.12, reducedMotion: false });
const yStill = still.filter((o) => o[0] === 'arc' && o[2] > layout.carRearY).map((o) => o[2]);
const yLater = later.filter((o) => o[0] === 'arc' && o[2] > layout.carRearY).map((o) => o[2]);
assert.ok(yStill.length && yLater.length);
assert.ok(yStill.some((y, i) => yLater[i] !== y), 'les arcs de traînée avancent d’un tick à l’autre');

const sunset = paint({ trail: findTrail('none'), t: 0, theme: 'sunset' });
assert.ok(sunset.some((o) => o[0] === 'stop' && o[2] === THEMES.sunset.skyTop));
assert.ok(!sunset.some((o) => o[0] === 'stop' && o[2] === THEMES.neon.skyTop));

let frames = 0;
const anims = [{ fn() { frames += 1; } }];
assert.equal(stepPreviewAnims(anims, 'screen-shop', false, false, 1.2), 1);
assert.equal(frames, 1);
assert.equal(garagePreviewShouldAnimate('screen-shop', false, false), true);
assert.equal(stepPreviewAnims(anims, 'screen-menu', false, false, 2), 0);
assert.equal(stepPreviewAnims(anims, 'screen-shop', true, false, 2), 0);
assert.equal(stepPreviewAnims(anims, 'screen-garage', false, true, 2), 0);
assert.equal(frames, 1, 'quitter la boutique ou reduced-motion fige la rAF');
assert.ok(sessionSrc.includes('stepPreviewAnims'));
assert.ok(sessionSrc.includes("id !== 'screen-shop'") || readFileSync(new URL('../js/ui-progress.js', import.meta.url), 'utf8').includes("id !== 'screen-shop' && id !== 'screen-garage'"));

const fresh = resolveQuickPlayLevel({ unlockedLevels: [1], cleared: {}, lastLevelId: 0 });
assert.equal(fresh.id, 1);
const last = resolveQuickPlayLevel({ unlockedLevels: [1, 2], cleared: { 1: true }, lastLevelId: 2 });
assert.equal(last.id, 2);
const lockedLast = resolveQuickPlayLevel({ unlockedLevels: [1], cleared: {}, lastLevelId: 5 });
assert.equal(lockedLast.id, 1);
assert.equal(levelIsPlayable(lockedLast, { unlockedLevels: [1], cleared: {} }), true);
const next = resolveQuickPlayLevel({ unlockedLevels: [1, 2], cleared: { 1: true }, lastLevelId: 0 });
assert.equal(next.id, 2);
const permis = resolveQuickPlayLevel({
  unlockedLevels: [1, 2, 3, 4, 5, 6],
  cleared: { 1: true, 2: true, 3: true, 4: true, 5: true },
  lastLevelId: 6,
});
assert.equal(permis.id, 6);
assert.equal(permis.diff, 'permisA');

const playBlock = (mainSrc.match(/on\('btn-play'[\s\S]*?\}\);/) || [''])[0];
const levelsBlock = (mainSrc.match(/on\('btn-menu-levels'[\s\S]*?\}\);/) || [''])[0];
assert.ok(playBlock.includes('startLevel('), 'Jouer démarre une partie');
assert.ok(playBlock.includes('resolveQuickPlayLevel'));
assert.ok(!playBlock.includes("show('screen-levels')"), 'Jouer n’ouvre plus la liste');
assert.ok(levelsBlock.includes("show('screen-levels')"), 'Niveaux ouvre le sélecteur');
assert.ok(!levelsBlock.includes('btn-play'));
assert.ok(sessionSrc.includes('setLastLevel'));
assert.ok(html.includes('id="play-target"'));

const menu = html.slice(html.indexOf('id="screen-menu"'), html.indexOf('id="screen-more"'));
const more = html.slice(html.indexOf('id="screen-more"'), html.indexOf('id="legacy-menu-anchors"'));
assert.ok(menu.includes('id="btn-menu-garage"'));
assert.ok(menu.includes('id="btn-menu-settings"'));
assert.ok(!more.includes('id="btn-garage"'), 'Plus ne contient plus Garage');
assert.ok(!more.includes('id="btn-settings"'), 'Plus ne contient plus Paramètres');
assert.ok(more.includes('id="btn-challenges"') && more.includes('id="btn-replays"') && more.includes('id="btn-help"') && more.includes('id="btn-achievements"'));
assert.ok(html.includes('id="btn-garage"') && html.includes('id="btn-settings"'), 'les IDs contrat restent dans le DOM');

function labels(chunk) {
  return [...chunk.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .map((m) => m[2].replace(/<[^>]+>/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase())
    .filter(Boolean);
}
const menuSet = new Set(labels(menu));
const overlap = labels(more).filter((l) => menuSet.has(l));
assert.deepEqual(overlap, [], `doublons menu/Plus : ${overlap.join(', ')}`);

console.log('OK - sprint 15 : aperçu live, traînée, Jouer direct, Plus sans doublons, version 1.3.119');
