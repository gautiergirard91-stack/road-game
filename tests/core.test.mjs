import assert from 'node:assert/strict';
import { judge, pointsFor, buildPattern, coinsForResult, accuracy, avgReaction, biasReaction, continueCost, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, axleDelta, mulberry32, dayKey, weekKey, dailyChallenge, weeklyQuests, fmtTime, scoreIsPlausible, maxPlausibleScore, ghostByLine, minPlayableGapPx, peakSpeedFor } from '../js/core.js';
import { LEVELS, WINDOWS, MAX_MISSES, CONTINUE_BASE_COST, SKINS, EFFECTS, ACHIEVEMENTS, CURRENCIES, DIFFICULTIES, THEME_SHOP, PACKS, SOUND_PACKS } from '../js/data.js';

assert.equal(judge(0), 'perfect');
assert.equal(judge(-WINDOWS.perfect), 'perfect');
assert.equal(judge(WINDOWS.perfect + 1), 'good');
assert.equal(judge(WINDOWS.good), 'good');
assert.equal(judge(WINDOWS.good + 1), 'passable');
assert.equal(judge(-WINDOWS.passable), 'passable');
assert.equal(judge(WINDOWS.passable + 1), null);
assert.equal(judge(-9999), null);

assert.equal(pointsFor('perfect', 0), 100);
assert.equal(pointsFor('good', 0), 60);
assert.equal(pointsFor('passable', 0), 25);
assert.ok(pointsFor('perfect', 10) > pointsFor('perfect', 0), 'combo augmente les points');
assert.equal(pointsFor('perfect', 100), Math.round(100 * (1 + 40 * 0.05)), 'combo plafonné à x40');

for (const level of LEVELS) {
  const pattern = buildPattern(level, 12345);
  assert.ok(pattern.length >= level.lines, `niveau ${level.id}: assez de lignes`);
  for (let i = 1; i < pattern.length; i++) {
    const gap = pattern[i].dist - pattern[i - 1].dist;
    const minGapMs = (gap / level.speed) * 1000;
    assert.ok(minGapMs > WINDOWS.passable, `niveau ${level.id}: écart jouable (${Math.round(minGapMs)} ms > ${WINDOWS.passable} ms)`);
    assert.ok(['dash', 'band', 'chevron', 'crosswalk'].includes(pattern[i].type));
    if (pattern[i].type === 'crosswalk') assert.ok(level.crosswalk, 'crosswalk uniquement dans les niveaux ville');
  }
  assert.ok(pattern[0].dist >= 600, 'délai de départ suffisant');
  const again = buildPattern(level, 12345);
  assert.deepEqual(pattern, again, 'pattern déterministe pour une seed donnée');
}
for (let i = 1; i < LEVELS.length; i++) {
  assert.ok(LEVELS[i].speed > LEVELS[i - 1].speed, `vitesse strictement croissante ${LEVELS[i - 1].id} -> ${LEVELS[i].id}`);
}
for (const level of LEVELS) {
  assert.ok((level.pDouble || 0) <= 0.35, `pDouble <= 0.35 niveau ${level.id}`);
}

const a = buildPattern(LEVELS[0], 1);
const b = buildPattern(LEVELS[0], 2);
assert.notDeepEqual(a, b, 'seeds différentes -> patterns différents');

const stats = { score: 800, perfects: 10, goods: 5, passables: 2, misses: 0, reactions: [30, 50, 80] };
assert.ok(coinsForResult(stats, LEVELS[0], false) > 0);
assert.ok(coinsForResult(stats, LEVELS[11], true) > coinsForResult(stats, LEVELS[0], false), 'niveau terminé rapporte plus');
assert.equal(accuracy(stats), 100);
assert.equal(accuracy({ ...stats, misses: 3 }), Math.round((17 / 20) * 100));
assert.equal(avgReaction(stats), 53);
assert.equal(avgReaction({ ...stats, reactions: [] }), null);
assert.equal(biasReaction({ reactionsSigned: [30, -12] }), 9);
assert.equal(biasReaction({ reactionsSigned: [-40, -20] }), -30);
assert.equal(biasReaction({ reactionsSigned: [] }), null);

const r = mulberry32(42);
assert.ok(r() >= 0 && r() < 1);

assert.equal(MAX_MISSES, 3, '3 vies avant game over');
assert.equal(continueCost(0), CONTINUE_BASE_COST);
assert.equal(continueCost(1), CONTINUE_BASE_COST * 2, 'coût doublé à chaque continue');
assert.equal(continueCost(2), CONTINUE_BASE_COST * 4);

// v1.3.19 : fmtTime (chrono speedrun)
assert.equal(fmtTime(0), '0:00.00');
assert.equal(fmtTime(75.5), '1:15.50');
assert.equal(fmtTime(9.999), '0:10.00');

const models = new Set(SKINS.map((s) => s.model));
assert.ok(models.has('berline') && models.has('sport') && models.has('citadine'), 'les 3 modèles de voiture sont présents');
assert.ok(SKINS.every((s) => s.model && s.color && typeof s.cost === 'number'), 'chaque skin a un modèle valide');

const pa = buildPattern(LEVELS[3], 7, 'permisA');
assert.ok(pa.every((l) => l.axle === 'front' || l.axle === 'rear'), 'permisA : chaque ligne a un essieu AV/AR');
assert.ok(pa.some((l) => l.axle === 'front') && pa.some((l) => l.axle === 'rear'), 'permisA : les deux essieux sont représentés');
const au = buildPattern(LEVELS[3], 7, 'auto');
assert.ok(au.every((l) => l.axle === 'rear'), 'auto école : tout est sur l\'essieu arrière');

assert.equal(maxMissesFor('auto'), 3, 'auto école : 3 vies');
assert.equal(maxMissesFor('permisA'), 5, 'permis A : 5 vies');
assert.equal(maxMissesFor('pilote'), 5, 'pilote : 5 vies');

let hasCrosswalk = false;
for (let s = 1; s <= 200 && !hasCrosswalk; s++) {
  if (buildPattern(LEVELS[3], s, 'auto').some((l) => l.type === 'crosswalk')) hasCrosswalk = true;
}
assert.ok(hasCrosswalk, 'niveaux ville : des passages piétons apparaissent');
assert.ok(buildPattern(LEVELS[0], 7, 'auto').every((l) => l.type !== 'crosswalk'), 'pas de passage piéton hors ville');

const wide = { perfect: 70, good: 150, passable: 240 };
assert.equal(judge(60, wide), 'perfect', 'fenêtres élargies : 60 ms = PARFAIT');
assert.equal(judge(60), 'good', 'fenêtres standard : 60 ms = BIEN');
assert.equal(judge(200, wide), 'passable');
assert.equal(judge(200), null);

assert.equal(LEVELS.find((l) => l.id === 6).cost, 0, 'le premier niveau Permis A est gratuit');
assert.equal(LEVELS.find((l) => l.id === 11).cost, 0, 'le premier niveau Pilote est gratuit');
assert.ok(LEVELS.filter((l) => l.id > 6 && l.id <= 10).every((l) => l.cost > 0 && l.cost <= 800), 'Permis A : coût de déblocage borné');
assert.ok(LEVELS.filter((l) => l.id > 11).every((l) => l.cost > 0 && l.cost <= 1000), 'Pilote : coût de déblocage borné');
assert.equal(firstClearBonus(LEVELS[0]), 72, 'bonus premier clear niveau 1');
assert.equal(firstClearBonus({ id: 900, weekly: true }), firstClearBonus(LEVELS[14]), 'orage hebdo payé comme le niveau 15, pas comme le niveau 900');
assert.equal(perfectClearBonus({ id: 100, weekend: true }), perfectClearBonus(LEVELS[14]), 'week-end doré payé comme le niveau 15');
assert.ok(firstClearBonus(LEVELS[11]) > firstClearBonus(LEVELS[0]), 'bonus croissant avec le niveau');
assert.ok(LEVELS.slice(0, 3).every((l) => l.theme === 'autoroute' && l.lines <= 20), 'niveaux autoroute raccourcis (parties rapides)');
assert.ok(LEVELS[0].lines <= 10 && LEVELS[0].speed >= 260, 'niveau 1 très court et un peu plus rapide');

assert.equal(LEVELS.length, 15, '15 niveaux (12 + 13/14/15)');
assert.ok(SKINS.length >= 10, 'au moins 10 voitures');
// --- boutique v1.3.4 : monnaies par article, packs, packs de sons ---
for (const it of [...SKINS, ...EFFECTS, ...THEME_SHOP, ...PACKS, ...SOUND_PACKS]) {
  assert.ok(CURRENCIES[it.currency || 'auto'], `article ${it.id} : monnaie valide (${it.currency || 'auto'})`);
  assert.ok(typeof it.cost === 'number' && it.cost >= 0, `article ${it.id} : coût valide`);
}
for (const p of PACKS) {
  assert.ok(p.items.length >= 2, `pack ${p.id} : au moins 2 contenus`);
  for (const it of p.items) {
    if (it.type === 'skin') assert.ok(SKINS.some((s) => s.id === it.id), `pack ${p.id} : skin ${it.id} existe`);
    if (it.type === 'effect') assert.ok(EFFECTS.some((e) => e.id === it.id), `pack ${p.id} : effet ${it.id} existe`);
  }
}
assert.ok(SOUND_PACKS.some((s) => s.id === 'default' && s.cost === 0), 'pack de sons par défaut présent et gratuit');
assert.ok(['rainbow', 'vignette', 'ghost'].every((id) => EFFECTS.some((e) => e.id === id)), 'nouveaux effets présents');
assert.ok(SKINS.some((s) => s.model === 'f1') && SKINS.some((s) => s.model === 'suv'), 'nouveaux modèles F1 et 4x4 présents');
assert.ok(EFFECTS.some((e) => e.id === 'fire'), 'effet feu présent');
assert.ok(ACHIEVEMENTS.length >= 13, 'au moins 13 succès');
assert.ok(new Set(LEVELS.map((l) => l.theme)).size >= 7, 'au moins 7 thèmes utilisés par les niveaux');

assert.equal(axleDelta(800, 700, 'rear'), 0, 'essieu arrière : delta nul');
assert.equal(axleDelta(800, 700, 'front'), 100, 'essieu avant : delta = écart AV/AR (ici 100 px)');
assert.ok(axleDelta(800, 702, 'front') >= 70, 'écart AV/AR suffisant pour séparer les deux taps (> 70 px)');

// --- v1.3.4 : full parfait, monnaies par difficulté, médaille collectionneur ---
const pcStats = { score: 1500, perfects: 15, goods: 0, passables: 0, misses: 0, reactions: [20, 30] };
assert.ok(isPerfectClear(pcStats), 'full parfait détecté');
assert.ok(!isPerfectClear({ ...pcStats, goods: 1 }), 'un BIEN casse le full parfait');
assert.ok(!isPerfectClear({ ...pcStats, misses: 1 }), 'un raté casse le full parfait');
assert.ok(!isPerfectClear({ ...pcStats, perfects: 0 }), 'sans PARFAIT, pas de full parfait');
assert.equal(perfectClearBonus(LEVELS[0]), 110, 'bonus full parfait niveau 1');
{
  const base = Math.round(pcStats.score / 14) + pcStats.perfects * 1;
  assert.equal(coinsForResult(pcStats, LEVELS[0], false), base, 'pas de bonus full parfait si niveau non terminé');
  assert.equal(coinsForResult(pcStats, LEVELS[0], true), base + 40 + LEVELS[0].id * 8 + perfectClearBonus(LEVELS[0]), 'full parfait terminé = bonus de pièces');
  assert.ok(coinsForResult(pcStats, LEVELS[14], true) > coinsForResult({ ...pcStats, goods: 1 }, LEVELS[14], true), 'le full parfait rapporte nettement plus');
}
for (const d of DIFFICULTIES) {
  assert.ok(CURRENCIES[d.id] && CURRENCIES[d.id].icon, `monnaie définie pour la difficulté ${d.id}`);
}
for (const l of LEVELS) {
  assert.ok(CURRENCIES[l.diff], `niveau ${l.id} : palier ${l.diff} avec monnaie dédiée`);
}
{
  const trophyAch = ACHIEVEMENTS.find((a) => a.id === 'trophy_all');
  assert.ok(trophyAch, 'succès collectionneur présent');
  assert.ok(trophyAch.test({ trophies: Object.fromEntries(LEVELS.map((l) => [l.id, true])) }), 'toutes les médailles = succès débloqué');
  assert.ok(!trophyAch.test({ trophies: { 1: true } }), '1 médaille insuffisante');
}

// --- v1.3.5 : défis du jour & quêtes hebdo (rétention) ---
{
  const d1 = new Date(2026, 10, 24); // mardi 24 nov 2026
  assert.equal(dayKey(d1), '2026-11-24');
  assert.equal(weekKey(d1), '2026-11-23', 'semaine commençant le lundi');
  const c1 = dailyChallenge(d1);
  assert.deepEqual(dailyChallenge(d1), c1, 'défi du jour déterministe (même jour = même défi)');
  assert.notDeepEqual(dailyChallenge(new Date(2026, 10, 25)), c1, 'défi différent le lendemain');
  assert.ok(['auto', 'permisA', 'pilote'].includes(c1.mode), 'mode valide');
  assert.ok(LEVELS.some((l) => l.id === c1.levelId), 'niveau valide');
  assert.ok(c1.target > 0 && c1.reward > 0 && c1.label.length > 3, 'cible/récompense/label OK');
  const c1Level = LEVELS.find((l) => l.id === c1.levelId);
  assert.equal(c1.mode, c1Level.diff, 'le défi se joue dans le palier du niveau');
  if (c1.kind === 'overtakes') assert.equal(c1Level.diff, 'pilote', 'dépassements = un niveau Pilote');
  for (let i = 0; i < 60; i++) {
    const c = dailyChallenge(new Date(2026, 0, 1 + i));
    const lvl = LEVELS.find((l) => l.id === c.levelId);
    assert.equal(c.mode, lvl.diff, 'mode = palier sur 60 jours');
    if (c.kind === 'overtakes') assert.equal(lvl.diff, 'pilote', 'dépassements toujours en Pilote');
  }
  const q = weeklyQuests(d1);
  assert.equal(q.length, 3, '3 quêtes hebdo');
  assert.equal(new Set(q.map((x) => x.kind)).size, 3, '3 quêtes de types distincts');
  assert.ok(q.every((x) => x.target > 0 && x.reward > 0), 'cibles/récompenses > 0');
  assert.deepEqual(weeklyQuests(d1), q, 'quêtes déterministes pour une même semaine');
}

{
  const lvl = LEVELS[0];
  assert.equal(scoreIsPlausible(lvl, { score: 0, lines: 10 }), true);
  assert.equal(scoreIsPlausible(lvl, { score: maxPlausibleScore(lvl, { lines: 10 }), lines: 10 }), true);
  assert.equal(scoreIsPlausible(lvl, { score: maxPlausibleScore(lvl, { lines: 10 }) + 1, lines: 10 }), false);
  assert.equal(scoreIsPlausible(lvl, { score: -1, lines: 10 }), false);
}

{
  const g = ghostByLine([{ a: 'rear', dt: 12, i: 2 }, { miss: 1 }, { a: 'front', dt: -8, i: 0 }]);
  assert.equal(g[2].dt, 12, 'fantôme indexé par ligne');
  assert.equal(g[0].dt, -8, 'fantôme AV sur la bonne ligne');
  const legacy = ghostByLine([{ a: 'rear', dt: 5 }, { miss: 1 }, { a: 'rear', dt: 9 }]);
  assert.equal(legacy[0].dt, 5);
  assert.equal(legacy[1].dt, 9, 'anciens replays : index séquentiel hors ratés');
  assert.ok(peakSpeedFor(LEVELS[14]) > LEVELS[14].speed, 'vitesse de pointe > nominale');
  assert.ok(minPlayableGapPx(peakSpeedFor(LEVELS[14])) > 130, 'double 130 px trop court à vitesse de pointe niv. 15');
  for (const level of LEVELS) {
    const pattern = buildPattern(level, 99);
    const peak = peakSpeedFor(level);
    for (let i = 1; i < pattern.length; i++) {
      const gapMs = ((pattern[i].dist - pattern[i - 1].dist) / peak) * 1000;
      assert.ok(gapMs > WINDOWS.passable, `niveau ${level.id}: écart jouable à vitesse de pointe (${Math.round(gapMs)} ms)`);
    }
  }
}

{
  const { SPECIAL_LEVELS, findLevelById } = await import('../js/data.js');
  const { piloteTune } = await import('../js/core.js');
  assert.equal(SKINS.length, 29, '29 voitures');
  assert.ok(SKINS.find((s) => s.id === 'rouge').cost <= 500 && SKINS.find((s) => s.id === 'bleue').cost <= 500, 'starters encore rapides');
  assert.ok(SKINS.find((s) => s.id === 'supercar').cost >= 30000, 'légendaire = vrai jalon');
  assert.ok(SKINS.find((s) => s.id === 'f1noire').cost > SKINS.find((s) => s.id === 'sport').cost, 'courbe de prix croissante');
  const sample = { score: 1500, perfects: 15, goods: 0, passables: 0, misses: 0 };
  assert.ok(coinsForResult(sample, LEVELS[0], true) < 400, 'un full parfait niveau 1 ne flood plus le portefeuille');
  assert.ok(firstClearBonus(LEVELS[0]) < 180, 'premier clear réduit vs v1.3.104');
  const dc = dailyChallenge(new Date(2026, 10, 24));
  assert.ok(dc.reward > 0 && dc.reward <= 330, 'défi du jour : récompense resserrée');
  assert.ok(weeklyQuests(new Date(2026, 10, 24)).every((q) => q.reward > 0 && q.reward < 200), 'quêtes hebdo resserrées');

  const l10 = LEVELS.find((l) => l.id === 10);
  const l11 = LEVELS.find((l) => l.id === 11);
  const l12 = LEVELS.find((l) => l.id === 12);
  const l15 = LEVELS.find((l) => l.id === 15);
  assert.ok(l11.speed - l10.speed <= 20, 'niveau 11 : cran de vitesse raisonnable vs 10');
  assert.ok(l12.speed - l11.speed <= 40, 'niveau 12 : plus de saut +70');
  assert.ok(l11.gapMin >= 330 && l11.gapMin > l15.gapMin, '11-13 : fenêtres de passage plus larges que 15');
  const t11 = piloteTune(l11);
  const t15 = piloteTune(l15);
  assert.ok(t11.sameGap > t15.sameGap && t11.grace > t15.grace && t11.warnDist > t15.warnDist, 'Pilote 11 plus lisible que 15');
  assert.ok(t11.oncomingLeadLeft >= 1300 && t11.swipeWindow >= 1.8, 'fenêtre de dépassement large en 11');
  assert.ok(t11.laneReturnRate >= 10, 'retour de voie réactif');

  assert.equal(SPECIAL_LEVELS.length, 5, '5 niveaux Sans repère');
  assert.ok(SPECIAL_LEVELS.every((l) => l.hideGuideLine && l.special && l.cost === 0), 'spéciaux gratuits, flag hideGuideLine');
  assert.ok(LEVELS.every((l) => !l.hideGuideLine), 'campagne 1-15 garde la ligne d’aide');
  assert.ok(!LEVELS.some((l) => l.special), 'spéciaux hors LEVELS (Survie / Champion inchangés)');
  for (const level of SPECIAL_LEVELS) {
    const pattern = buildPattern(level, 7, level.diff);
    assert.ok(pattern.length >= level.lines, `spécial ${level.id}: assez de lignes`);
    assert.equal(findLevelById(level.id).id, level.id);
    assert.equal(firstClearBonus(level), firstClearBonus({ id: level.payoutAs }), 'payout spécial mappé');
  }
}

console.log('OK - tous les tests passent (' + LEVELS.length + ' niveaux vérifiés)');
