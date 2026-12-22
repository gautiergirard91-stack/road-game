import assert from 'node:assert/strict';

Object.defineProperty(globalThis, 'window', {
  value: { innerWidth: 390, innerHeight: 844, devicePixelRatio: 2 },
  configurable: true,
});

const { Game, MODELS, CAR_STYLES, frontGuideY, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } = await import('../js/game.js');
const { LEVELS, ENDLESS_LEVEL, SKINS, EFFECTS, THEME_SHOP, PACKS, SOUND_PACKS } = await import('../js/data.js');
const { canSubmitToLeaderboard } = await import('../js/core.js');
const { readFileSync } = await import('node:fs');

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

function makeGame(level, mode, extra = {}) {
  const events = { judge: [], miss: 0, threshold: 0, end: null };
  const game = new Game(makeCanvas(), {
    level,
    mode,
    skinId: 'default',
    effects: [],
    audio: {},
    onJudge: (e) => events.judge.push(e),
    onMiss: () => {
      events.miss++;
    },
    onThreshold: () => {
      events.threshold++;
    },
    onEnd: (stats) => {
      events.end = stats;
    },
    ...extra,
  });
  return { game, events };
}

function autoTap(game, skipCrosswalk = false) {
  for (const line of game.lines) {
    if (line.state !== 'pending' || line.hits.rear) continue;
    if (skipCrosswalk && line.type === 'crosswalk') continue;
    const d = game.distance - line.dist;
    if (Math.abs(d) < 4) {
      game.tap('rear');
      return;
    }
  }
}

function step(game, seconds, tapper) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds && game.running; t += dt) {
    if (tapper) tapper(game);
    game.update(dt);
    game.render();
  }
}

{
  const { game, events } = makeGame(LEVELS[0], 'auto');
  game.start();
  const total = game.lines.length;
  step(game, 40, autoTap);
  assert.ok(events.judge.length >= 8, `au moins 8 lignes tapées (reçu ${events.judge.length})`);
  assert.equal(events.miss, 0, 'aucun raté avec tap précis');
  assert.ok(game.score > 0, 'score > 0');
  assert.ok(game.remaining < total, 'badge lignes restantes a diminué');
  assert.ok(events.end && events.end.completed, 'niveau terminé proprement');
}

{
  const { game, events } = makeGame(LEVELS[0], 'auto');
  game.start();
  step(game, 40, null);
  assert.ok(events.threshold >= 1, 'seuil de ratés atteint sans tap');
  assert.ok(game.paused, 'pause en attente de décision');
  game.resumeWithContinue();
  assert.equal(game.paused, false, 'continue : reprise');
  assert.equal(game.stats.misses, 0, 'continue : ratés remis à zéro');
}

{
  const { game } = makeGame(LEVELS[3], 'auto');
  game.start();
  game.lines = game.lines.filter((l) => l.type !== 'crosswalk'); // déterministe : un seul passage piéton
  game.spawnLine('crosswalk', 800);
  let sawSlow = false;
  const dt = 1 / 60;
  for (let t = 0; t < 30 && game.running; t += dt) {
    autoTap(game, true);
    game.update(dt);
    game.render();
    if (game.autoStop && game.slow < 0.99) sawSlow = true;
  }
  assert.ok(sawSlow, "régression: en mode auto, la voiture doit ralentir pour le piéton (autoStop)");
}

{
  const { game, events } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.forceBlocker();
  game.tOncoming = 9999; // v1.3.76 : pas de voiture de face pendant ce test (on teste le retour manuel)
  let swiped = false;
  const dt = 1 / 60;
  for (let t = 0; t < 20 && game.running; t += dt) {
    autoTap(game);
    game.update(dt);
    if (!swiped && game.blocker) {
      game.swipeLeft();
      swiped = true;
      game.tSame = 9999;
    }
  }
  assert.ok(swiped, 'swipe devant le bloqueur');
  assert.equal(game.stats.overtakes, 1, '1 dépassement comptabilisé');
  assert.ok(events.judge.some((e) => e.overtake), 'événement overtake émis');
  for (let t = 0; t < 10 && game.running; t += dt) game.update(dt);
  assert.equal(game.laneTarget, 0.28, 'v1.3.76 : PLUS de retour auto — la voiture RESTE à gauche après le dépassement');
  game.paused = false; game.pendingContinue = false; // pas de bouton Continuer dans le test
  game.maxMisses = Infinity; // un essieu avant non tapé ne doit pas figer le retour de voie
  game.swipeRight(); // v1.3.76 : retour manuel (swipe → / flèche droite)
  for (let t = 0; t < 2 && game.running; t += dt) game.update(dt);
  assert.ok(game.laneTarget === 0.72 && game.carXFrac > 0.68, 'retour manuel à droite via swipeRight');
}

{
  const { game } = makeGame(LEVELS[0], 'permisA');
  game.start();
  const before = game.frontAxleY;
  globalThis.window.innerHeight = 700;
  game.resize();
  assert.notEqual(game.frontAxleY, before, 'frontAxleY recalculé après resize');
  assert.ok(game.frontAxleY < game.wheelY, 'guide AV au-dessus du guide AR');
  assert.equal(game.frontAxleY, frontGuideY(game.wheelY, MODELS.berline.bodyH), 'guide AV sur les roues avant peintes');
  globalThis.window.innerHeight = 844;
  game.resize();
}

{
  // v1.3.4 : le combo ne monte QUE sur PARFAIT
  const { game, events } = makeGame(LEVELS[0], 'auto');
  game.start();
  const l1 = game.lines[0];
  game.distance = l1.dist; // roues pile sur la ligne
  game.tap('rear');
  assert.equal(events.judge.at(-1).result, 'perfect');
  assert.equal(game.combo, 1, 'PARFAIT -> combo 1');
  const l2 = game.lines.find((l) => l.state === 'pending');
  game.distance = l2.dist + game.effSpeed * 0.08; // ~80 ms -> BIEN
  game.tap('rear');
  assert.equal(events.judge.at(-1).result, 'good');
  assert.equal(game.combo, 1, 'BIEN ne fait PAS monter le combo');
  const l3 = game.lines.find((l) => l.state === 'pending');
  game.distance = l3.dist;
  game.tap('rear');
  assert.equal(events.judge.at(-1).result, 'perfect');
  assert.equal(game.combo, 2, 'PARFAIT -> combo 2');
}

{
  // v1.3.4 : dépassement autorisé DÈS que la voiture est visible à l'écran (pas besoin d'attendre)
  const { game, events } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tSame = 9999;
  game.sameDir.push({ p: game.distance + game.wheelY - 100, v: game.level.speed * 0.5, color: '#fff', w: 60, overtaken: false, grace: 0 });
  assert.equal(game.blocker, null, 'pas encore de bloqueur proche (hors BLOCK_RANGE)');
  game.combo = 4;
  game.swipeLeft();
  assert.equal(game.stats.overtakes, 1, "dépassement dès l'arrivée à l'écran");
  assert.equal(game.laneTarget, 0.28, 'voie de gauche visée');
  assert.ok(events.judge.some((e) => e.overtake), 'événement overtake émis');
  assert.equal(game.combo, 4, 'dépassement ne gonfle plus le combo');
}

{
  // v1.3.103 : bloqué dans le trafic = −1 vie, plus une mort sèche
  const { game, events } = makeGame(LEVELS[10], 'pilote');
  game.start();
  game.tSame = 9999;
  game.sameDir.push({ p: game.distance + 80, v: game.level.speed * 0.4, color: '#fff', w: 60, overtaken: false, grace: 2 });
  game.blocker = game.sameDir[0];
  game.slow = 0.01;
  game.updateTraffic(0.05);
  assert.ok(game.running, 'le trafic ne termine plus la partie d’un coup');
  assert.equal(game.stats.misses, 1, 'blocage trafic = 1 raté');
  assert.ok(events.miss >= 1, 'onMiss appelé');
}

{
  // v1.3.7 : pendant un dépassement, l'entre-sens devant est vidé et aucun spawn en sens inverse tant que la voiture est à gauche
  const { game } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tSame = 9999;
  game.oncoming.push(
    { p: game.distance + game.wheelY + 100, v: -300, color: '#fff', w: 60 }, // devant (au-dessus de l'écran, approche)
    { p: game.distance + game.wheelY - game.h - 200, v: -300, color: '#fff', w: 60 } // déjà passé sous l'écran
  );
  game.sameDir.push({ p: game.distance + game.wheelY - 100, v: game.level.speed * 0.5, color: '#fff', w: 60, overtaken: false, grace: 0 });
  game.swipeLeft();
  assert.equal(game.stats.overtakes, 1, 'dépassement déclenché');
  assert.equal(game.oncoming.length, 1, "l'entre-sens devant est vidé au dépassement (reste seulement la voiture passée)");
  assert.ok(game.oncoming.every((c) => game.wheelY + game.distance - c.p > game.h + 40), 'aucune voiture en sens inverse visible/devant');
  game.carXFrac = 0.28;
  game.laneTarget = 0.28;
  const n = game.oncoming.length;
  game.tOncoming = 0.01;
  for (let i = 0; i < 10; i++) game.updateTraffic(1 / 60);
  // v1.3.76 : spawn autorisé même à gauche, MAIS avec un lead ≥ ~1000 px (fenêtre d'action)
  const spawnedLeft = game.oncoming.filter((c) => c.p - game.distance > game.h + 500);
  assert.ok(game.oncoming.length >= n, 'v1.3.76 : le sens inverse continue de spawn même quand on est à gauche');
  assert.ok(spawnedLeft.every((c) => c.p - game.distance >= game.h + 900), 'les nouvelles voitures de face spawnent loin (lead ≥ ~1050 px = ~1,5-2,5 s)');
  game.carXFrac = 0.72;
  game.laneTarget = 0.72;
  game.tOncoming = 0.01;
  game.updateTraffic(1 / 60);
  assert.ok(game.oncoming.length > n, 'spawn en sens inverse aussi quand on est à droite');
}

{
  // v1.3.4 : piéton -> la voiture s'arrête AVANT le passage piéton, pas au milieu
  const { game } = makeGame(LEVELS[3], 'auto');
  game.start();
  game.lines = game.lines.filter((l) => l.type !== 'crosswalk'); // déterministe : un seul passage piéton
  game.spawnLine('crosswalk', 500);
  const dt = 1 / 60;
  let stoppedBefore = false;
  for (let t = 0; t < 30 && game.running; t += dt) {
    game.update(dt);
    game.render();
    if (game.autoStop && game.slow <= 0.05 && game.ped) {
      const cw = game.ped.line; // le passage piéton concerné par le piéton en cours
      if (game.lineY(cw) <= game.wheelY - 40) stoppedBefore = true; // arrêtée au moins 40 px avant la ligne
    }
  }
  assert.ok(stoppedBefore, "à l'arrêt pour le piéton, la voiture est AVANT le passage piéton");
}

{
  // v1.3.102 : tap à l'arrêt tant que le piéton n'a pas fini -> ligne NON validée, 0 miss
  const { game, events } = makeGame(LEVELS[3], 'auto');
  game.start();
  game.lines = game.lines.filter((l) => l.type !== 'crosswalk');
  game.spawnLine('crosswalk', 500);
  const dt = 1 / 60;
  let tapped = false;
  for (let t = 0; t < 20 && game.running; t += dt) {
    game.update(dt);
    if (!tapped && game.autoStop && game.ped && game.effSpeed === 0) {
      const cw = game.ped.line;
      const pedX = game.ped.x;
      game.tap('rear');
      assert.equal(cw.state, 'pending', 'tap pendant la traversée : passage encore pending');
      assert.equal(cw.hits.rear, null, 'tap pendant la traversée : essieu AR non validé');
      assert.equal(game.stats.misses, 0, 'tap pendant la traversée : pas de cœur perdu');
      assert.ok(game.ped && game.ped.x === pedX, 'le piéton continue de traverser');
      assert.equal(events.judge.length, 0, 'aucun jugement « PASSAGE CÉDÉ »');
      tapped = true;
      break;
    }
  }
  assert.ok(tapped, 'la voiture s’est bien arrêtée pour le piéton');
}

{
  // v1.3.102 : une voiture d'en face ne traverse plus le piéton
  const { game } = makeGame(LEVELS[3], 'auto');
  game.start();
  game.tOncoming = 9999;
  game.oncoming = [];
  game.lines = game.lines.filter((l) => l.type !== 'crosswalk');
  game.spawnLine('crosswalk', 500);
  const dt = 1 / 60;
  let placed = false;
  let overlap = false;
  for (let t = 0; t < 25 && game.running; t += dt) {
    game.update(dt);
    if (!placed && game.ped && game.autoStop && game.slow <= 0.05) {
      game.oncoming.push({ p: game.ped.line.dist + 180, v: -280, color: '#f00', w: 60 });
      placed = true;
    }
    if (placed && game.ped) {
      const c = game.oncoming[0];
      if (!c) break;
      const sy = game.wheelY + game.distance - c.p;
      const pedOnRoad = game.ped.x > game.roadX && game.ped.x < game.roadX + game.roadW;
      const half = c.w * 0.95;
      if (pedOnRoad && Math.abs(sy - game.ped.y) < half + 12) overlap = true;
    }
  }
  assert.ok(placed, 'voiture de face placée pendant la traversée');
  assert.equal(overlap, false, 'la voiture d’en face ne percute plus le piéton');
}

// v1.3.4 : chaque skin a un modèle de voiture existant ; v1.3.12 : chaque style de rendu est connu
for (const s of SKINS) {
  assert.ok(MODELS[s.model], `modèle ${s.model} existe pour le skin ${s.id}`);
  assert.ok(CAR_STYLES.includes(s.style || 'photo'), `style ${s.style || 'photo'} connu pour le skin ${s.id}`);
  // v1.3.13 : l'aperçu boutique de chaque skin se rend sans erreur
  renderCarPreview({ getContext: () => makeCtx(), style: {}, width: 0, height: 0 }, s);
}

// v1.3.14 : tous les modèles sont en vue de dessus (plus longs que larges)
for (const [id, mm] of Object.entries(MODELS)) {
  assert.ok(mm.bodyH > mm.w, `modèle ${id} en vue de dessus (bodyH ${mm.bodyH} > w ${mm.w})`);
}

{
  // v1.3.68 : speedrun dispo dans TOUTES les difficultés (plus de forçage Permis A)
  const { game, events } = makeGame(LEVELS[0], 'auto', { speedrun: true });
  game.start();
  assert.equal(game.mode, 'auto', 'v1.3.68 : speedrun en auto -> mode auto conservé');
  assert.equal(makeGame(LEVELS[0], 'pilote', { speedrun: true }).game.mode, 'pilote', 'v1.3.68 : speedrun en pilote -> pilote conservé');
  assert.equal(makeGame(LEVELS[0], 'permisA', { speedrun: true }).game.mode, 'permisA', 'speedrun en permisA -> permisA');
  assert.equal(game.bonusSpeed, 0, 'pas de bonus au départ');
  const l1 = game.lines[0];
  game.distance = l1.dist;
  game.tap('rear');
  assert.equal(events.judge.at(-1).result, 'perfect');
  assert.ok(game.bonusSpeed > 0, 'PARFAIT -> bonus de vitesse accumulé');
  game.update(1 / 60);
  assert.ok(game.effSpeed > game.level.speed, 'effSpeed > vitesse de base après un PARFAIT');
  const e0 = game.elapsed;
  for (let i = 0; i < 30; i++) game.update(1 / 60);
  assert.ok(game.elapsed > e0 + 0.4, 'le chrono speedrun tourne');
  game.registerMiss(null, 'rear');
  assert.equal(game.bonusSpeed, 0, 'raté -> TOUTE la vitesse perdue');
  game.update(1 / 60);
  assert.ok(Math.abs(game.effSpeed - game.level.speed * game.slow) < 1e-6, 'effSpeed retombe sur la vitesse de base');
}

// v1.3.15 : au moins 10 modèles de voiture
assert.ok(Object.keys(MODELS).length >= 10, `au moins 10 modèles (reçu ${Object.keys(MODELS).length})`);

const fakeCanvas = () => ({ getContext: () => makeCtx(), style: {}, width: 0, height: 0 });

// v1.3.16 : l'aperçu boutique de chaque effet se rend sans erreur (SANS voiture dans l'aperçu, v1.3.17)
for (const e of EFFECTS) {
  renderEffectPreview(fakeCanvas(), e);
}

// v1.3.17 : aperçus des thèmes, packs et packs de sons
for (const t of THEME_SHOP) renderThemePreview(fakeCanvas(), t.id);
for (const p of PACKS) renderPackPreview(fakeCanvas(), p);
for (const sp of SOUND_PACKS) renderSoundPreview(fakeCanvas(), sp);

// v1.3.18 : aperçu de chaque niveau (taille carte 52×52) dans la liste des niveaux
for (const l of [...LEVELS, ENDLESS_LEVEL]) renderThemePreview(fakeCanvas(), l.theme, 52, 52);

{
  // v1.3.22 : la délimitation des zones se dessine en Permis A / Pilote (haut/bas ou gauche/droite), pas en auto
  const { game: gH } = makeGame(LEVELS[0], 'permisA', { access: { colorblind: false, horizontalZones: true } });
  gH.start();
  gH.update(1 / 60);
  gH.render(); // ne doit pas crash avec la ligne verticale gauche/droite
  const { game: gV } = makeGame(LEVELS[0], 'pilote', { access: { colorblind: false, horizontalZones: false } });
  gV.start();
  gV.update(1 / 60);
  gV.render(); // ligne horizontale haut/bas
}


{
  // v1.3.76 : collision frontale — rester à gauche avec une voiture de face au même niveau = fin
  const { game, events } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tSame = 9999;
  game.tOncoming = 9999;
  game.carXFrac = 0.28;
  game.laneTarget = 0.28;
  game.oncoming.push({ p: game.distance + 5, v: -300, color: '#fff', w: 60 });
  game.updateTraffic(1 / 60);
  assert.ok(!game.running && events.end && events.end.reason === 'oncoming', "collision de face = fin de partie (raison 'oncoming')");
}

{
  // v1.3.76 : indicateur d'alerte danger quand une voiture de face approche (joueur à gauche)
  const { game } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tSame = 9999;
  game.tOncoming = 9999;
  game.carXFrac = 0.28;
  game.laneTarget = 0.28;
  game.oncoming.push({ p: game.distance + 300, v: -300, color: '#fff', w: 60 });
  game.updateTraffic(1 / 60);
  assert.ok(game.danger > 0.3 && game.danger < 1, `alerte danger active (danger=${game.danger.toFixed(2)}) quand une voiture de face est à 300 px`);
  game.carXFrac = 0.72; // revenu à droite -> plus d'alerte
  game.updateTraffic(1 / 60);
  assert.equal(game.danger, 0, 'plus d’alerte une fois revenu à droite');
}

{
  // v1.3.76 : jamais 2 voitures d'affilée < 520 px dans la file de droite
  const { game } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tOncoming = 9999;
  game.tSame = 0.01;
  game.sameDir.push({ p: game.distance + 200, v: game.level.speed * 0.5, color: '#fff', w: 60, overtaken: true, grace: 0 });
  game.updateTraffic(1 / 60);
  assert.equal(game.sameDir.length, 1, 'pas de 2e voiture tant qu’une est à moins de 520 px devant (même doublée)');
  game.sameDir[0].p = game.distance - 600; // la voiture est passée derrière
  game.tSame = 0.01;
  game.updateTraffic(1 / 60);
  assert.ok(game.sameDir.some((c) => c.p > game.distance + 400), 'spawn repris quand la file est libre (nouvelle voiture devant, l’ancienne est filtrée derrière)');
}

{
  // v1.3.76 : swipeRight no-op si déjà à droite ; swipeLeft nécessite une cible
  const { game } = makeGame(LEVELS[0], 'pilote');
  game.start();
  game.tSame = 9999;
  game.swipeRight();
  assert.equal(game.laneTarget, 0.72, 'swipeRight à droite = no-op');
  game.swipeLeft();
  assert.equal(game.stats.overtakes, 0, 'swipeLeft sans cible = pas de dépassement');
}


{
  // v1.3.77 : mode unique — raté = +0,5 s de pénalité, timeMs final inclut les pénalités
  const { game, events } = makeGame(LEVELS[0], 'auto', { speedrun: true });
  game.start();
  game.registerMiss(null, 'rear'); // simule un raté
  assert.equal(game.penaltyMs, 500, 'raté = +500 ms de pénalité de temps');
  game.registerMiss(null, 'rear');
  assert.equal(game.penaltyMs, 1000, '2 ratés = +1000 ms');
  game.finish(false);
  assert.ok(events.end.timeMs >= Math.round(game.elapsed * 1000) + 1000, 'timeMs final = chrono + pénalités');
}


{
  // v1.3.78 : timeMs figé au DERNIER TAP (résolution de la dernière ligne), pas à la frame de fin (+80 px)
  const { game, events } = makeGame(LEVELS[0], 'auto', { speedrun: true });
  game.start();
  game.remaining = 1;
  const line = game.lines.find((l) => l.state === 'pending');
  line.dist = game.distance; // dy = 0 pour l'essieu arrière -> PARFAIT pile au 0 ms
  game.tap('rear');
  assert.equal(game.remaining, 0, 'dernière ligne résolue par le tap');
  assert.ok(game.lastResolveMs !== null, 'lastResolveMs figé au dernier tap');
  const tResolve = game.elapsed;
  game.elapsed += 0.5; // la voiture roule encore visuellement avant finish()
  game.finish(true);
  assert.equal(events.end.timeMs, Math.round(tResolve * 1000), 'timeMs = instant du dernier tap, pas de la frame de fin (+80 px)');
  assert.ok(Array.isArray(game.stats.reactionsSigned) && game.stats.reactionsSigned.length === 1 && game.stats.reactionsSigned[0] === 0, 'dtMs signé enregistré (0 = pile au 0 ms)');
}


{
  // v1.3.79 : mode lecture replay — les taps enregistrés sont rejoués automatiquement, entrée joueur ignorée
  const rep = { seed: 1, mode: 'auto', taps: [{ a: 'rear', dt: 0, t: 0 }] };
  const { game, events } = makeGame(LEVELS[0], 'auto', { speedrun: true, replay: rep });
  game.start();
  game.tap('rear'); // entrée joueur -> ignorée en mode replay
  assert.equal(game.stats.reactions.length, 0, 'entrée joueur ignorée en mode replay');
  const line0 = game.lines.find((l) => l.state === 'pending');
  line0.dist = 0; // à la 1re frame distance = 0 -> dy = 0 -> le tap replay fait PARFAIT
  game.update(0.2); // t = 200 ms >= 0 -> le tap du replay est joué
  assert.equal(game.stats.reactions.length, 1, 'tap du replay rejoué automatiquement à son instant');
  assert.equal(game.stats.reactionsSigned[0], 0, 'dtMs rejoué = 0 (ligne sous la roue)');
  assert.ok(Array.isArray(game.replay.taps), 'replay.taps existe');
}

{
  // Chantier 1 : le centre de ligne sur les roues peintes = PARFAIT (niveaux 1, 3, 6)
  const gameSrc = readFileSync(new URL('../js/game.js', import.meta.url), 'utf8');
  assert.ok(gameSrc.includes('const axleF = top + len * 0.17'), 'essieu AV peint à 17 % depuis le nez');
  assert.ok(gameSrc.includes('const axleR = baseY - len * 0.13'), 'essieu AR peint à 13 % au-dessus du pare-chocs');
  assert.ok(gameSrc.includes('const bob = 0;'), 'v1.3.102 : plus de flottement de caisse en partie');
  assert.ok(gameSrc.includes('const baseY = wheelY + m.bodyH * 0.13 + bob'), 'caisse descendue pour poser l’essieu AR sur wheelY');

  function paintedAxles(wheelY, bodyH, bob = 0) {
    const baseY = wheelY + bodyH * 0.13 + bob;
    const top = baseY - bodyH;
    return { rear: baseY - bodyH * 0.13, front: top + bodyH * 0.17 };
  }

  for (const [name, m] of Object.entries(MODELS)) {
    const wheelY = Math.round(844 * 0.78);
    const painted = paintedAxles(wheelY, m.bodyH, 0);
    assert.ok(Math.abs(painted.rear - wheelY) < 1e-9, `${name}: roues AR peintes sur wheelY`);
    assert.ok(Math.abs(painted.front - (wheelY - m.bodyH * 0.70)) < 1e-9, `${name}: roues AV peintes à 70 % au-dessus`);
    assert.ok(Math.abs(frontGuideY(wheelY, m.bodyH) - painted.front) <= 0.5, `${name}: guide AV sur les roues avant (±0,5 px d’arrondi)`);
  }

  function tapWhenLineCenterOnWheels(level, mode, axle) {
    const { game, events } = makeGame(level, mode);
    game.start();
    game.distance = 0;
    const line = {
      type: 'dash',
      dist: 800,
      axle,
      hits: { front: null, rear: null },
      state: 'pending',
      result: null,
      flash: 0,
      glow: 0,
    };
    game.lines = [line];
    game.remaining = 1;
    const targetY = axle === 'front' ? game.frontAxleY : game.wheelY;
    game.distance = line.dist - game.wheelY + targetY; // lineY == essieu visé
    assert.equal(game.lineY(line), targetY, `niveau ${level.id}: centre de ligne sur l’essieu ${axle}`);
    game.tap(axle);
    return { game, events, line };
  }

  for (const level of [LEVELS[0], LEVELS[2]]) {
    const { events, line } = tapWhenLineCenterOnWheels(level, 'auto', 'rear');
    assert.equal(line.hits.rear, 'perfect', `niveau ${level.id}: centre sur roues AR = PARFAIT`);
    assert.equal(events.judge[0] && events.judge[0].result, 'perfect', `niveau ${level.id}: popup PARFAIT`);
  }

  {
    const front = tapWhenLineCenterOnWheels(LEVELS[5], 'permisA', 'front');
    assert.equal(front.line.hits.front, 'perfect', 'niveau 6: centre sur roues AV = PARFAIT');
    const rear = tapWhenLineCenterOnWheels(LEVELS[5], 'permisA', 'rear');
    assert.equal(rear.line.hits.rear, 'perfect', 'niveau 6: centre sur roues AR = PARFAIT');
  }

  // v1.3.102 : bob = 0, les roues restent sur la ligne de jugement
  {
    const { game } = makeGame(LEVELS[0], 'auto');
    game.start();
    const painted = paintedAxles(game.wheelY, MODELS.berline.bodyH, 0);
    const line = { type: 'dash', dist: 800, axle: 'rear', hits: { front: null, rear: null }, state: 'pending', result: null, flash: 0, glow: 0 };
    game.lines = [line];
    game.distance = line.dist - game.wheelY + painted.rear;
    game.tap('rear');
    assert.equal(line.hits.rear, 'perfect', 'bob 0: centre de ligne sur roues AR = PARFAIT');
  }

  assert.equal(canSubmitToLeaderboard({ pseudo: 'A', uid: 'u1', lineBeat: false }), true, 'tic décoché : partie propre encore éligible si compte lié');
  assert.equal(canSubmitToLeaderboard({ pseudo: 'A', uid: 'u1' }), true, 'tic allumé : éligible si compte lié');
  const mainSrc = readFileSync(new URL('../js/session.js', import.meta.url), 'utf8');
  assert.ok(!/canSubmitToLeaderboard\([^)]*lineBeat/.test(mainSrc), 'l’envoi classement ne lit pas lineBeat');
  assert.ok(mainSrc.includes('const scoreBoard = !isReplay && !usedContinue && plausible && canSubmitToLeaderboard(app.save);'), 'envoi score = compte lié + partie propre');
  assert.ok(!mainSrc.includes('hudScore.textContent = fmtTime'), 'le HUD score n’est plus écrasé par le chrono');
}

{
  const { SPECIAL_LEVELS } = await import('../js/data.js');
  const texts = [];
  const rects = [];
  function recCanvas() {
    const ctx = new Proxy({}, {
      get(t, k) {
        if (k === 'measureText') return () => ({ width: 10 });
        if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (k === 'fillText') return (s) => { texts.push(String(s)); };
        if (k === 'fillRect') return (...a) => { rects.push(a); };
        return () => {};
      },
      set() { return true; },
    });
    return { getContext: () => ctx, style: {}, width: 0, height: 0 };
  }
  const normal = makeGame(LEVELS[0], 'auto');
  normal.game.start();
  normal.game.render();
  const special = SPECIAL_LEVELS[0];
  const events = { judge: [], miss: 0, threshold: 0, end: null };
  const g = new Game(recCanvas(), {
    level: special, mode: 'auto', skinId: 'default', effects: [], audio: {},
    onJudge: (e) => events.judge.push(e), onMiss: () => { events.miss++; },
    onThreshold: () => { events.threshold++; }, onEnd: (stats) => { events.end = stats; },
  });
  g.start();
  texts.length = 0;
  g.drawAxleGuides();
  assert.ok(!texts.includes('AR') && !texts.includes('AV'), 'Sans repère : pas de labels AV/AR');
  const labels = [];
  const g2 = new Game(recCanvas(), {
    level: LEVELS[5], mode: 'permisA', skinId: 'default', effects: [], audio: {},
    onJudge: () => {}, onMiss: () => {}, onThreshold: () => {}, onEnd: () => {},
  });
  g2.start();
  labels.push(...texts);
  texts.length = 0;
  g2.drawAxleGuides();
  assert.ok(texts.includes('AR') && texts.includes('AV'), 'campagne Permis A : guides AV/AR toujours dessinés');
  g.render();
}

console.log('OK - smoke test moteur : 12 scénarios sans crash, mécaniques vérifiées');
