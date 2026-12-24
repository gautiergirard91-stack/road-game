import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
const uiLb = readFileSync(new URL('../js/ui-leaderboard.js', import.meta.url), 'utf8');
const uiProg = readFileSync(new URL('../js/ui-progress.js', import.meta.url), 'utf8');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const cfg = readFileSync(new URL('../js/config.js', import.meta.url), 'utf8');
const version = JSON.parse(readFileSync(new URL('../version.json', import.meta.url), 'utf8'));
const ci = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');

const lbHtml = html.slice(html.indexOf('id="screen-leaderboard"'), html.indexOf('id="screen-season"'));
const dailyHtml = html.slice(html.indexOf('id="screen-daily-lb"'), html.indexOf('id="screen-replays"'));

assert.equal(cfg.includes("VERSION = '1.3.117'"), true);
assert.equal(sw.includes('roadtap-v123'), true);
assert.equal(version.version, '1.3.117');
assert.equal(ci.includes('node tests/sprint10.test.mjs'), true);

for (const id of [
  'btn-leaderboard-back',
  'lb-source',
  'btn-pseudo',
  'lb-scope',
  'friends-bar',
  'friend-input',
  'btn-friend-add',
  'friends-list',
  'friend-requests-in',
  'friend-requests-out',
  'lb-filter',
  'lb-sort',
  'lb-level-filter',
  'leaderboard-list',
  'btn-lb-daily',
  'lb-podium',
  'lb-me-card',
  'lb-status-badge',
]) {
  assert.ok(lbHtml.includes(`id="${id}"`), `écran classement conserve #${id}`);
}

assert.ok(lbHtml.includes('lb-screen'));
assert.ok(lbHtml.includes('lb-seg'));
assert.ok(lbHtml.includes('lb-scroll'));
assert.ok(lbHtml.includes('lb-diag'));
assert.ok(lbHtml.includes('Diagnostic'));
assert.ok(dailyHtml.includes('id="daily-lb-podium"'));
assert.ok(dailyHtml.includes('id="daily-lb-me"'));
assert.ok(dailyHtml.includes('id="daily-lb-status-badge"'));
assert.ok(dailyHtml.includes('id="daily-lb-list"'));
assert.ok(dailyHtml.includes('id="btn-daily-lb-play"'));

assert.ok(css.includes('.lb-podium'));
assert.ok(css.includes('.lb-podium-slot.gold'));
assert.ok(css.includes('.lb-podium-slot.silver'));
assert.ok(css.includes('.lb-podium-slot.bronze'));
assert.ok(css.includes('.lb-me-card'));
assert.ok(css.includes('.lb-status-badge.on'));
assert.ok(css.includes('.lb-skel'));
assert.ok(css.includes('.lb-empty'));
assert.ok(css.includes('.lb-row.me'));
assert.ok(css.includes('#lb-level-filter.lb-scroll'));
assert.ok(css.includes('flex-wrap: nowrap'));
assert.ok(css.includes('.lb-time'));

assert.ok(uiLb.includes('function paintPodium'));
assert.ok(uiLb.includes('function paintMeCard'));
assert.ok(uiLb.includes('function paintSkeleton'));
assert.ok(uiLb.includes('function paintEmpty'));
assert.ok(uiLb.includes('Ta position'));
assert.ok(uiLb.includes("cls: 'gold'"));
assert.ok(uiLb.includes("cls: 'silver'"));
assert.ok(uiLb.includes("cls: 'bronze'"));
assert.ok(uiLb.includes('top.slice(3)'));
assert.ok(uiLb.includes("{ id: 'season', name: '🗓️ Saison' }"));
assert.ok(uiLb.includes("{ id: 'reaction', name: '⚡ Réaction' }"));
assert.ok(uiLb.includes("{ id: 'all', name: '🌐 Tous niveaux' }"));
assert.ok(uiLb.includes('await leaderboard.getAll(app.lbFilter)') || uiLb.includes('await leaderboard.getAll(lbFilter)'));
assert.ok(uiLb.includes('leaderboard.filterLevel(all, app.lbLevelFilter)') || uiLb.includes('leaderboard.filterLevel(all, lbLevelFilter)'));
assert.ok(uiLb.includes('leaderboard.buildTimeMap(srAll, app.lbFilter, app.lbLevelFilter)') || uiLb.includes('leaderboard.buildTimeMap(srAll, lbFilter, lbLevelFilter)'));
assert.ok(uiLb.includes('class="lb-time"'));
assert.ok(uiLb.includes('timeByPlayer.get(leaderboard.playerKey(e))'));
assert.ok(uiLb.includes("lbScope === 'friends' && !me") || uiLb.includes("app.lbScope === 'friends' && !me"));
assert.ok(uiLb.includes('leaderboard.submitDuel('));
assert.ok(uiLb.includes('⚔️ Défier'));
assert.ok(uiLb.includes("yes.textContent = 'Accepter'"));
assert.ok((uiLb.match(/stScores = leaderboard\.getLbStatus\(\);/g) || []).length === 4);
assert.ok(uiLb.includes('(onglet 👥 Amis'));
assert.ok(uiLb.includes('niveau « ${LEVEL_NAME_BY_ID[Number('));
assert.ok(!uiLb.includes("{ id: 'speedrun', name: '⏱ Speedrun' }"));

assert.ok(uiProg.includes('daily-lb-podium'));
assert.ok(uiProg.includes('function paintDailyPodium'));
assert.ok(uiProg.includes('Ta position'));
assert.ok(uiProg.includes('top.slice(3)'));

console.log('OK - sprint 10 : refonte classement, podium, Ta position, version 1.3.117');
