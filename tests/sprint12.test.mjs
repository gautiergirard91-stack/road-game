import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  renderGarageRoadPreview,
  previewReducedMotion,
  garagePreviewShouldAnimate,
} from '../js/game.js';
import { findSkin, findTrail, SPECIAL_LEVELS } from '../js/data.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const shopSrc = readFileSync(new URL('../js/ui-shop.js', import.meta.url), 'utf8');
const progSrc = readFileSync(new URL('../js/ui-progress.js', import.meta.url), 'utf8');
const sessionSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
const mainSrc = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

assert.equal(cfg.includes("VERSION = '1.3.116'"), true);
assert.equal(sw.includes('roadtap-v122'), true);
assert.equal(version.version, '1.3.116');
assert.equal(ci.includes('node tests/sprint12.test.mjs'), true);

const menuHtml = html.slice(html.indexOf('id="screen-menu"'), html.indexOf('id="screen-more"'));
const levelsHtml = html.slice(html.indexOf('id="screen-levels"'), html.indexOf('id="screen-garage"'));
const garageHtml = html.slice(html.indexOf('id="screen-garage"'), html.indexOf('id="screen-leaderboard"'));
const shopHtml = html.slice(html.indexOf('id="screen-shop"'), html.indexOf('id="screen-over"'));

for (const id of [
  'btn-play',
  'btn-daily-play',
  'btn-daily-lb',
  'btn-daily',
  'btn-shop',
  'btn-leaderboard',
  'btn-more',
  'daily-track-card',
  'season-pass-card',
  'menu-streak-badge',
  'menu-season-reward',
  'btn-menu-levels',
  'btn-menu-garage',
  'btn-menu-season',
  'btn-menu-settings',
  'menu-hub',
]) {
  assert.ok(menuHtml.includes(`id="${id}"`), `menu conserve/ajoute #${id}`);
}

assert.ok(menuHtml.includes('menu-studio'));
assert.ok(menuHtml.includes('menu-hub-card'));
assert.ok(menuHtml.includes('Course du Jour'));
assert.ok(css.includes('.menu-hub'));
assert.ok(css.includes('.menu-hub-card'));
assert.ok(css.includes('#screen-menu .menu-cta'));

for (const id of ['btn-levels-back', 'btn-help-timing-levels', 'difficulty-picker', 'levels-list', 'levels-filter']) {
  assert.ok(levelsHtml.includes(`id="${id}"`), `niveaux conserve #${id}`);
}
assert.ok(levelsHtml.includes('levels-studio'));
assert.ok(html.includes('Mode unique'), 'libellé Mode unique conservé (contrat v1.3.77)');
assert.ok(css.includes('.level-card'));
assert.ok(css.includes('.level-badge'));
assert.ok(css.includes('#levels-filter.levels-filter'));
assert.ok(css.includes('levels-grid'));
assert.ok(progSrc.includes('Sans repère'));
assert.ok(progSrc.includes("id: 'special'"));
assert.ok(progSrc.includes("name: 'Tout voir'"));
assert.ok(progSrc.includes('level-card'));
assert.equal(SPECIAL_LEVELS.map((l) => l.id).join(','), '201,202,203,204,205');

for (const id of [
  'garage-list',
  'garage-effects',
  'garage-themes',
  'garage-trails',
  'garage-road-preview',
  'garage-live',
  'btn-garage-live-cta',
  'garage-trail-preview',
  'btn-garage-back',
]) {
  assert.ok(garageHtml.includes(`id="${id}"`), `garage conserve/ajoute #${id}`);
}
for (const id of ['shop-skins', 'shop-road-preview', 'shop-live', 'btn-shop-live-cta', 'shop-trail-preview', 'btn-shop-back']) {
  assert.ok(shopHtml.includes(`id="${id}"`), `boutique conserve/ajoute #${id}`);
}

assert.ok(css.includes('.garage-live'));
assert.ok(css.includes('.garage-road-preview'));
assert.ok(gameSrc.includes('export function renderGarageRoadPreview'));
assert.ok(gameSrc.includes('export function previewReducedMotion'));
assert.ok(gameSrc.includes('export function garagePreviewShouldAnimate'));
assert.ok(shopSrc.includes('renderGarageRoadPreview'));
assert.ok(shopSrc.includes('setPreviewSkin'));
assert.ok(shopSrc.includes('TRAILS'));
assert.ok(sessionSrc.includes('garagePreviewShouldAnimate'));
assert.ok(sessionSrc.includes('previewReducedMotion'));
assert.ok(progSrc.includes("id !== 'screen-shop' && id !== 'screen-garage'"));
assert.ok(progSrc.includes('clearPreviews()'));
assert.ok(mainSrc.includes("on('btn-menu-garage'"));
assert.ok(mainSrc.includes("show('screen-shop')"));
assert.ok(mainSrc.includes('renderShop()'));

assert.equal(previewReducedMotion({ reduceAnims: true }), true);
assert.equal(previewReducedMotion({ reduceFx: true }), true);
assert.equal(garagePreviewShouldAnimate('screen-garage', false, false), true);
assert.equal(garagePreviewShouldAnimate('screen-shop', false, false), true);
assert.equal(garagePreviewShouldAnimate('screen-menu', false, false), false);
assert.equal(garagePreviewShouldAnimate('screen-garage', true, false), false);
assert.equal(garagePreviewShouldAnimate('screen-garage', false, true), false);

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
    },
  );
}

const canvas = { getContext: () => makeCtx(), style: {}, width: 0, height: 0, clientWidth: 320, clientHeight: 160 };
const skin = findSkin('rouge');
const trail = findTrail('neon_cyan');
renderGarageRoadPreview(canvas, { skin, trail, t: 1.25, reducedMotion: false, w: 320, h: 160 });
assert.ok(canvas.width > 0 && canvas.height > 0, 'aperçu live dimensionne le canvas');
renderGarageRoadPreview(canvas, { skin, trail, t: 4.2, reducedMotion: true, w: 320, h: 160 });
renderGarageRoadPreview(canvas, { skin: findSkin('default'), trail: findTrail('none'), t: 0 });

console.log('OK - sprint 12 : menu studio, niveaux, garage live, reduced-motion, version 1.3.116');
