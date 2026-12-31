import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, SPECIAL_LEVELS, PACKS, SOUND_PACKS, DAILY_LEVEL_ID, findSkin, findLevelById } from './data.js';
import { dailyLevelForDate, dailyLevelMatchingSeed, utcDayKey, dailyHudLabel, generateDailyTrack } from './daily.js';
import { xpForRun, listClaimableRewards, SEASON_TIERS } from './season.js';
import {
  overReducedMotion,
  countUpPlan,
  xpAnimPlan,
  nextRankDelta,
  perfectPercent,
  animateCount,
  animateXpBar,
  cancelOverAnims,
} from './over-run.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview, previewReducedMotion, stepPreviewAnims } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor, playPerfectCombo, feverChime, startRhythmGroove, stopRhythmGroove, setRhythmBpm, setRhythmFever, setAudioOffsetMs } from './audio.js';
import { shouldUseRhythmGrid } from './rhythm.js';
import { clampDt } from './perf.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine, mulberry32 } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { submitGameCenterScore } from './gamecenter.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { pushCloud } from './cloud-sync.js';
import { show, refreshCoins, cur, renderDifficultyPicker, renderLevels, checkAchievements, updateTier } from './ui-progress.js';
import { syncAccessCheckboxes, prefersReducedMotion } from './ui-settings.js';
import {
  buildGhostTimeline,
  pushGhostSample,
  ghostHudState,
  evaluateGhostDuel,
} from './ghost.js';
import {
  applyModifierWindows,
  atRiskBonus,
  BANK_COMBO_MIN,
  canBankCombo,
  drawCampaignModifiers,
  drawDailyModifiers,
  findModifier,
  modifierCoinMul,
  modifierScoreAffecting,
  OVER_SHOW_DELAY_MS,
  retryRestartPlan,
  rollChest,
  shouldOfferModifiers,
  soCloseProgress,
} from './retention.js';

const hudScore = $('#hud-score');
const hudCombo = $('#hud-combo');
const hudLevel = $('#hud-level');
const hudLives = $('#hud-lives');
const hudFever = $('#hud-fever');
const hudFeverFill = $('#hud-fever-fill');
const hudFeverLabel = $('#hud-fever-label');
const hudGhost = $('#hud-ghost');

function gameAccess() {
  return {
    colorblind: app.save.colorblind,
    horizontalZones: !app.save.verticalZones,
    hitMarker: !!app.save.hitMarker,
    reduceAnims: !!app.save.reduceAnims,
    reduceFx: !!app.save.reduceFx,
    reducedMotion: prefersReducedMotion(),
    vibrate: app.save.vibrate !== false,
    latencyOffsetMs: app.save.latencyOffsetMs || 0,
    audioOffsetMs: app.save.audioOffsetMs || 0,
  };
}

function gameAudio() {
  return { tap: sfx.tap, perfect: sfx.perfect, perfectCombo: playPerfectCombo, good: sfx.good, passable: sfx.passable, fail: sfx.fail, win: sfx.win, miss: sfx.miss, coin: sfx.coin, closeCall: sfx.closeCall, fever: feverChime, lineBeat: scheduleLineBeat, musicAnchor: musicLineAnchor, rhythmBpm: setRhythmBpm, rhythmFever: setRhythmFever, rhythmStop: stopRhythmGroove };
}

export function updateFeverHud(game) {
  if (!hudFever || !hudFeverFill) return;
  const gauge = game && game.fever ? Math.max(0, Math.min(100, game.fever.gauge || 0)) : 0;
  const on = !!(game && game.fever && game.fever.active);
  hudFeverFill.style.width = `${gauge}%`;
  hudFever.classList.toggle('fever-on', on);
  if (hudFeverLabel) hudFeverLabel.textContent = on ? 'FEVER ×1.5' : '';
}

export function updateGhostHud(game) {
  if (!hudGhost) return;
  const live = !!(game && game.ghostTimeline && !game.replayPlay);
  hudGhost.classList.toggle('hidden', !live);
  if (!live) return;
  const hud = ghostHudState(game.score, game.ghostTimeline, (game.time || 0) * 1000, game.ghostSample);
  hudGhost.textContent = hud.label;
  hudGhost.classList.toggle('ahead', hud.tone === 'ahead');
  hudGhost.classList.toggle('behind', hud.tone === 'behind');
  hudGhost.classList.toggle('tied', hud.tone === 'tied');
}

function makeGhostCanvas() {
  if (typeof document !== 'undefined' && document.createElement) {
    const c = document.createElement('canvas');
    c.width = 390;
    c.height = 844;
    return c;
  }
  const ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  return { getContext: () => ctx, style: {}, width: 390, height: 844 };
}

export function simulateGhostTimeline(level, replay, windows) {
  const timeline = buildGhostTimeline(replay);
  if (!level || !replay || !Array.isArray(replay.taps) || !replay.taps.length) return timeline;
  try {
    const ghost = new Game(makeGhostCanvas(), {
      level,
      mode: replay.mode || level.diff || 'auto',
      skinId: replay.carId || 'default',
      trail: 'none',
      speedrun: true,
      training: true, // vies infinies : on rejoue tous les taps même si un jugement dérive
      replay,
      rhythmGrid: shouldUseRhythmGrid(replay),
      windows: applyModifierWindows(windows || WINDOWS, replay.modifier),
      modifier: replay.modifier || null,
      closeCall: replay.pacing === 1,
      pacing: replay.pacing === 1,
      effects: [],
      access: {},
      audio: {},
      onJudge: () => {},
      onMiss: () => {},
      onThreshold: () => {
        if (ghost.pendingContinue) ghost.resumeWithContinue();
      },
      onEnd: () => {},
    });
    ghost.start();
    pushGhostSample(timeline, 0, ghost.carXFrac, 0);
    const dt = 1 / 60;
    const maxT = Math.max(8, ((replay.timeMs || 0) / 1000) + 8);
    let guard = 0;
    while (ghost.running && ghost.time < maxT && guard++ < 60 * 600) {
      if (ghost.paused && ghost.pendingContinue) ghost.resumeWithContinue();
      ghost.update(dt);
      pushGhostSample(timeline, Math.round(ghost.time * 1000), ghost.carXFrac, ghost.score);
    }
    timeline.simulated = timeline.samples.length > 1;
    if (Number.isFinite(replay.score) && timeline.samples.length) {
      timeline.samples[timeline.samples.length - 1].score = Math.max(0, Math.round(replay.score));
    }
  } catch {
    timeline.simulated = false;
  }
  return timeline;
}


export function updateLives(m) {
  if (!hudLives) return;
  const max = maxMissesFor(app.save.difficulty);
  hudLives.textContent = '❤️'.repeat(Math.max(0, max - m)) + '🖤'.repeat(Math.min(m, max));
}

export function showContinue() {
  const max = maxMissesFor(app.save.difficulty);
  $('#continue-title').textContent = `💥 ${app.game ? app.game.stats.misses : max}/${max} ratés !`;
  const offer = !app.save.trainingOfferSeen && !app.save.training;
  const trainBtn = $('#btn-continue-train');
  if (trainBtn) trainBtn.classList.toggle('hidden', !offer);
  const sub = $('#continue-sub');
  if (sub) {
    sub.textContent = offer
      ? 'Le PARFAIT est à ±45 ms. L’entraînement donne des vies infinies et ralentit la route (hors classement). Continuer ajoute 2 s : le score de cette partie ne va pas au classement.'
      : 'Continuer ajoute 2 secondes au chrono. Le score de cette partie ne va pas au classement.';
  }
  if (offer) store.setTrainingOfferSeen();
  $('#continue-overlay').classList.add('active');
}

export function hideContinue() {
  $('#continue-overlay').classList.remove('active');
}

export const effWindows = () => { // v1.3.82 #11 : fenêtres adaptatives (hors classement si != standard)
  if (app.save.wideWindows) return { perfect: 70, good: 150, passable: 240 };
  if (app.save.windowLevel === 'large') return { perfect: 60, good: 130, passable: 210 };
  if (app.save.windowLevel === 'xlarge') return { perfect: 90, good: 200, passable: 320 };
  return WINDOWS;
};

export const TUT_LEVEL = { ...ENDLESS_LEVEL, id: 0, name: 'Tutoriel', speed: 230, gapMin: 540, gapMax: 720, w: { dash: 1 }, pDouble: 0, endless: true };


export function lessonFor(level) {
  if (!level || level.endless || level.weekend || level.weekly || level.daily) return null;
  if (level.special) return null;
  if (level.id === 4 && !app.save.tutorialCross) return 'cross';
  if (level.id === 6 && !app.save.tutorialPermis) return 'permis';
  if (level.id === 11 && !app.save.tutorialPilote) return 'pilote';
  return null;
}

export function openLevel(level) {
  const lesson = lessonFor(level);
  if (lesson) startTutorial(lesson, () => startLevel(level));
  else startLevel(level);
}

export function startTutorial(kind = 'intro', thenLevel = null) {
  app.tutActive = true;
  show('screen-game');
  $('#pause-overlay').classList.remove('active');
  $('#tut-banner').classList.remove('hidden');
  const tutMode = kind === 'pilote' ? 'pilote' : kind === 'permis' ? 'permisA' : 'auto';
  hudLevel.textContent = kind === 'intro' ? '👶 Tutoriel' : '📘 Leçon';
  const lb0 = $('#lane-btns');
  if (lb0) {
    lb0.classList.add('hidden'); // cachés au tutoriel d'accueil
    if (tutMode === 'pilote') lb0.classList.remove('hidden'); // leçon Pilote : les boutons font partie du geste
  }
  hudScore.textContent = '0';
  hudCombo.textContent = '';
  updateFeverHud(null);
  updateGhostHud(null);
  updateBankHud(null);
  updateModHud(null);
  app.continuesThisRun = 0;
  updateLives(0);
  logEvent('tutorial_start', {});
  unlockAudio(); // v1.3.91 : reprise du contexte audio au geste « 👶 »
  setMusicEnabled(app.save.music && app.save.sound); // v1.3.91 : la musique démarre aussi dans le tutoriel
  musicKick(TUT_LEVEL.id); // v1.3.92 : thème du tutoriel
  setAudioOffsetMs(app.save.audioOffsetMs || 0);
  app.game = new Game($('#game'), {
    level: TUT_LEVEL,
    skinId: app.save.skin,
    trail: app.save.trail || 'none',
    mode: tutMode,
    tutorial: true,
    windows: effWindows(),
    access: { ...gameAccess(), hitMarker: !!app.save.hitMarker, lineBeat: app.save.lineBeat !== false, ghost: ghostByLine((store.getReplay(app.save.difficulty, TUT_LEVEL.id) || {}).taps) },
    effects: app.save.selectedEffects,
    audio: gameAudio(),
    rhythmGrid: true,
    onJudge: (e) => {
      hudScore.textContent = String(e.score);
      hudCombo.textContent = e.combo >= 2 ? `COMBO x${e.combo}` : '';
      updateFeverHud(app.game);
      setMusicCombo(musicComboForJudge(e.combo, e.result));
      app.tut?.onJudge(e);
    },
    onMiss: (m) => {
      updateLives(m);
      musicSting(); // v1.3.42 : mini-thème d'échec + intensité remise à 0
      setMusicCombo(0);
      updateFeverHud(app.game);
      app.tut?.onMiss();
    },
    onThreshold: () => {},
    onEnd: () => {},
  });
  app.game.start();
  if (app.save.music && app.save.sound) startRhythmGroove(app.game.rhythm.bpm);
  else stopRhythmGroove();
  $('#hud-coins').textContent = `${cur(tutMode).icon} ${store.getWallet(tutMode)}`;
  app.tut = new Tutorial(
    app.game,
    { text: $('#tut-text'), dots: $('#tut-dots'), read: $('#tut-read'), slider: $('#tut-slider'), quit: $('#tut-quit') },
    () => {
      const rewarded = !!(app.tut && app.tut.rewarded);
      app.tutActive = false;
      app.tut = null;
      $('#tut-banner').classList.add('hidden');
      logEvent('tutorial_done', { kind });
      if (kind === 'intro') {
        toast(rewarded ? '🏁 Tutoriel terminé ! +80 🪙' : '🏁 Tutoriel terminé');
        refreshCoins();
        renderDifficultyPicker();
        renderLevels();
        show('screen-levels');
      } else if (thenLevel) {
        toast('Leçon terminée');
        thenLevel();
      } else {
        show('screen-levels');
      }
    },
    () => {
      app.tutActive = false;
      app.tut = null;
      $('#tut-banner').classList.add('hidden');
      logEvent('tutorial_aborted', { kind });
      toast(kind === 'intro'
        ? 'Tutoriel interrompu — relance-le depuis Plus.'
        : 'Leçon interrompue — elle reviendra à la prochaine tentative de ce niveau.');
      renderDifficultyPicker();
      renderLevels();
      show('screen-levels');
    },
    kind
  );
  app.lastT = performance.now();
  cancelAnimationFrame(app.rafId);
  app.rafId = requestAnimationFrame(loop);
}

export async function replayHash(rep) {
  const canon = JSON.stringify(rep);
  try {
    if (globalThis.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canon));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* repli hash maison */ }
  const fnv = (str, basis) => {
    let h = basis;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, '0');
  };
  let out = fnv(canon, 0x811c9dc5) + fnv(canon.split('').reverse().join(''), 0x811c9dc5);
  while (out.length < 64) out += fnv(out + canon, 0x01000193);
  return out.slice(0, 64);
}

on('btn-share', 'click', async () => { // v1.3.81 #18 : carte de score partageable (Web Share API, repli presse-papiers)
  if (!app.lastShare) return;
  const s = app.lastShare;
  const txt = `🏁 ${s.score} pts · ⏱ ${fmtTime((s.timeMs || 0) / 1000)}${s.rank ? ` · #${s.rank} ` : ' '}sur ${s.levelName} (${s.modeName}) — Road Tap Racer https://roadtap.uk`;
  try {
    if (navigator.share) await navigator.share({ title: 'Road Tap Racer', text: txt });
    else { await navigator.clipboard.writeText(txt); toast('📋 Score copié dans le presse-papiers !'); }
  } catch {
    try { await navigator.clipboard.writeText(txt); toast('📋 Score copié !'); } catch { toast(txt); }
  }
});

function resolveDailyLevel(level, replayRep) {
  if (!level || !(level.daily || level.id === DAILY_LEVEL_ID)) return level;
  if (replayRep && Number.isFinite(Number(replayRep.seed))) {
    return dailyLevelMatchingSeed(replayRep.seed, replayRep.dailyDate || utcDayKey());
  }
  return dailyLevelForDate(utcDayKey());
}

export function startDailyTrack(replayRep = null) {
  startLevel(dailyLevelForDate(utcDayKey()), replayRep);
}

function clearTutorialOverlay() {
  if (!app.tutActive) return;
  app.tutActive = false;
  app.tut = null;
  const tutBanner = $('#tut-banner');
  if (tutBanner) tutBanner.classList.add('hidden');
}

export function startGhostChallenge(replay) {
  if (!replay || !Array.isArray(replay.taps) || !replay.taps.length) {
    toast('Fantôme illisible — retour au menu');
    show('screen-menu');
    return false;
  }
  const level = replay.levelId === DAILY_LEVEL_ID
    ? dailyLevelMatchingSeed(replay.seed, replay.dailyDate)
    : findLevelById(replay.levelId);
  if (!level) {
    toast('Niveau du fantôme introuvable');
    show('screen-menu');
    return false;
  }
  app.ghostChallenge = replay;
  app.keepGhost = true;
  app.pendingShare = replay;
  const chooser = $('#ghost-chooser');
  if (chooser) chooser.classList.add('hidden');
  startLevel(level);
  return true;
}

function hideModifierPicker() {
  const el = $('#mod-picker');
  if (el) {
    el.classList.add('hidden');
    el.classList.remove('active');
  }
}

function updateBankHud(game) {
  const hud = $('#hud-bank');
  const btn = $('#btn-bank-combo');
  const enabled = !app.save.bankOff && game && !game.replayPlay && !game.tutorial;
  const combo = game ? game.combo : 0;
  const risk = enabled ? atRiskBonus(combo, { mul: game.bankMul, enabled: game.bankEnabled }) : 0;
  if (hud) {
    hud.classList.toggle('hidden', !(enabled && risk > 0));
    hud.classList.toggle('at-risk', risk > 0);
    hud.textContent = risk > 0 ? `À risque +${risk}` : 'À risque +0';
  }
  if (btn) {
    const showBtn = !!(enabled && canBankCombo(combo, game.bankEnabled) && game.running && !game.paused);
    btn.classList.toggle('hidden', !showBtn);
    btn.textContent = risk > 0 ? `Encaisser +${risk}` : 'Encaisser';
  }
}

function updateModHud(mod) {
  const el = $('#hud-mod');
  if (!el) return;
  const m = typeof mod === 'string' ? findModifier(mod) : mod;
  el.classList.toggle('hidden', !m);
  el.textContent = m ? m.name : '';
}

function showModifierPicker(level) {
  const picker = $('#mod-picker');
  const cards = $('#mod-picker-cards');
  if (!picker || !cards) {
    app.pendingRunOpts = { modReady: true, modifier: null };
    startLevel(level);
    return;
  }
  const choices = level && level.daily
    ? drawDailyModifiers(level.dailyDate || utcDayKey())
    : drawCampaignModifiers(level.id, app.save.difficulty, store.bumpRunIndex());
  app.pendingModLevel = level;
  app.pendingModChoices = choices;
  cards.innerHTML = '';
  for (const mod of choices) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mod-card';
    b.innerHTML = `<b>${mod.name}</b><span>${mod.desc}</span>`;
    b.addEventListener('click', () => {
      hideModifierPicker();
      app.pendingRunOpts = { modReady: true, modifier: mod };
      startLevel(level);
    });
    cards.appendChild(b);
  }
  picker.classList.remove('hidden');
  picker.classList.add('active');
}

export function startLevel(level, replayRep = null) {
  const runOpts = app.pendingRunOpts || {};
  app.pendingRunOpts = null;
  clearTutorialOverlay();
  hideModifierPicker();
  unlockAudio(); //
  setMusicEnabled(app.save.music && app.save.sound);
  musicKick(level.id);
  if (!app.keepGhost) { app.ghostChallenge = null; app.ghostTimeline = null; }
  app.keepGhost = false;
  const ghostRep = !replayRep && app.ghostChallenge ? app.ghostChallenge : null;
  level = resolveDailyLevel(level, replayRep || ghostRep);
  if (!replayRep && !ghostRep && !runOpts.modReady && shouldOfferModifiers(level, app.save, false)) {
    showModifierPicker(level);
    return;
  }
  const runMod = runOpts.modifier || (replayRep && replayRep.modifier ? findModifier(replayRep.modifier) : null) || (ghostRep && ghostRep.modifier ? findModifier(ghostRep.modifier) : null);
  app.runModifier = runMod;
  app.currentLevel = level;
  const lockedMode = (replayRep && replayRep.mode) || (ghostRep && ghostRep.mode) || (level.endless ? (app.save.survivalMode || 'auto') : (level.diff || 'auto'));
  store.setDifficulty(lockedMode);
  const lvl = (app.save.training && !replayRep && !ghostRep) ? { ...level, speed: Math.max(60, Math.round(level.speed * (app.save.trainSpeed || 1))) } : level;
  setMusicCombo(0);
  if (!replayRep && !ghostRep && level && level.id >= 1 && level.id <= 15 && !level.daily && !level.endless && !level.special && !level.weekend && !level.weekly) {
    store.setLastLevel(level.id);
  }
  cancelOverAnims();
  setAudioOffsetMs(app.save.audioOffsetMs || 0);

  clearLineBeats(); // v1.3.46 : on annule les beats de ligne de la partie précédente
  app.watchingReplay = replayRep || null;
  app.watchingLevel = replayRep ? level : null;
  show('screen-game');
  const chrome = $('#replay-chrome');
  if (chrome) chrome.classList.toggle('hidden', !replayRep); // v1.3.113 : chrome aussi pour les replays locaux
  if (!replayRep) {
    app.sharedReplay = null;
    app.replayRate = 1;
    app.replayScrubbing = false;
  } else if (!replayRep.shared) {
    app.replayRate = app.replayRate || 1;
  }
  if (replayRep) {
    const banner = $('#replay-banner-text');
    if (banner && !replayRep.shared) banner.textContent = `Replay · ${level.name}`;
    const badge = $('#replay-input');
    if (badge) badge.classList.add('hidden');
  }
  $('#pause-overlay').classList.remove('active');
  hudLevel.textContent = level.daily ? dailyHudLabel(generateDailyTrack(level.dailyDate || utcDayKey())) : (level.special ? `★ ${level.name}` : `${level.id}. ${level.name}`);
  if (replayRep) hudLevel.textContent = '▶ REPLAY · ' + hudLevel.textContent; // v1.3.79 : badge mode lecture
  if (ghostRep) hudLevel.textContent = '👻 FANTÔME · ' + hudLevel.textContent;
  if (app.save.training && !replayRep && !ghostRep) hudLevel.textContent = '🎓 ENTRAÎNEMENT · ' + hudLevel.textContent; // v1.3.82 #1
  if (level.hideGuideLine && !replayRep) toast('Sans repère : juge les lignes à l’œil, sans la ligne d’aide.');
  const laneBtns = $('#lane-btns'); // v1.3.95 : boutons de voie = mode pilote uniquement (pas en replay)
  if (laneBtns) laneBtns.classList.toggle('hidden', !!replayRep || app.save.difficulty !== 'pilote');
  hudScore.textContent = '0';
  updateFeverHud(null);
  if (ghostRep) {
    app.ghostTimeline = simulateGhostTimeline(lvl, ghostRep, effWindows());
  } else {
    app.ghostTimeline = null;
  }
  updateGhostHud(null);
  const ht0 = $('#hud-time'); if (ht0) ht0.textContent = '0:00.00';
  clearInterval(app.hudTimer); // v1.3.77 : chrono live dans le HUD (mode unique)
  app.hudTimer = setInterval(() => { const t = $('#hud-time'); if (t && app.game) t.textContent = fmtTime(app.game.elapsed + (app.game.penaltyMs || 0) / 1000); }, 100);
  hudCombo.textContent = '';
  app.continuesThisRun = 0;
  updateLives(0);
  $('#hud-coins').textContent = `${cur(app.save.difficulty).icon} ${store.getWallet(app.save.difficulty)}`;
  logEvent('level_start', { level: level.id, mode: app.save.difficulty });
  app.game = new Game($('#game'), {
    level: lvl, // v1.3.82 #1
    training: !!app.save.training && !ghostRep, // v1.3.82 #1 : vies infinies (hors défi fantôme)
    skinId: (replayRep && replayRep.skinId) || (replayRep && replayRep.carId) || app.save.skin,
    trail: app.save.trail || 'none',
    mode: ghostRep && ghostRep.mode ? ghostRep.mode : (replayRep && replayRep.mode ? replayRep.mode : app.save.difficulty), // v1.3.68 + v1.3.90 : un replay rejoue le mode d'origine
    speedrun: true, // v1.3.77 : mode unique — chrono + pénalités + vitesse bonus TOUJOURS actifs
    replay: replayRep || undefined, // v1.3.79 : mode lecture d'un replay enregistré (hors classement)
    rhythmGrid: ghostRep ? shouldUseRhythmGrid(ghostRep) : (replayRep ? shouldUseRhythmGrid(replayRep) : true),
    ghostTimeline: ghostRep ? app.ghostTimeline : null,
    ghostSkin: ghostRep ? (findSkin(ghostRep.carId) || findSkin('default')) : null,
    ghostName: ghostRep ? (ghostRep.playerName || 'Pilote') : '',
    themeOverride: (replayRep && replayRep.shared) ? undefined : (app.save.highContrast ? 'highcontrast' : (app.save.themeOverride || undefined)), // v1.3.80 : contraste élevé prioritaire
    windows: applyModifierWindows(effWindows(), runMod),
    modifier: runMod,
    bankEnabled: !app.save.bankOff,
    closeCall: true,
    pacing: !(replayRep && replayRep.pacing !== 1),
    access: { ...gameAccess(), hitMarker: !!app.save.hitMarker, lineBeat: app.save.lineBeat !== false, ghost: ghostByLine((store.getReplay(app.save.difficulty, level.id) || {}).taps) },
    effects: app.save.selectedEffects,
    audio: gameAudio(),
    onJudge: (e) => {
      hudScore.textContent = String(e.score); // v1.3.77 : le score reste l'affichage principal, le chrono est dans #hud-time
      hudCombo.textContent = e.combo >= 2 ? `COMBO x${e.combo}` : '';
      updateFeverHud(app.game);
      updateGhostHud(app.game);
      updateBankHud(app.game);
      setMusicCombo(musicComboForJudge(e.combo, e.result));
    },
    onMiss: (m) => {
      updateLives(m);
      musicSting(); // v1.3.42 : raté = sting + retour au calme
      setMusicCombo(0);
      updateFeverHud(app.game);
      updateGhostHud(app.game);
      updateBankHud(app.game);
    },
    onThreshold: replayRep ? () => {} : showContinue, // v1.3.90 : pas d'overlay « continuer » pendant un replay
    onEnd: onGameEnd,
  });
  app.game.start();
  if (app.save.music && app.save.sound) startRhythmGroove(app.game.rhythm.bpm);
  else stopRhythmGroove();
  updateGhostHud(app.game);
  updateModHud(runMod);
  updateBankHud(app.game);
  if (runMod) toast(`Bonus : ${runMod.name}${modifierScoreAffecting(runMod) ? ' — hors classement en ligne' : ''}`);
  app.lastT = performance.now();
  cancelAnimationFrame(app.rafId);
  app.rafId = requestAnimationFrame(loop);
}

// v1.3.90 : la mécanique de compte à rebours auto « niveau suivant » est RETIRÉE —
// le joueur avance quand il veut via le bouton « ▶ Niveau suivant » (btn-over-next) ou Niveaux/Menu.

export async function onGameEnd(stats, level) {
  hideContinue();
  clearInterval(app.hudTimer); app.hudTimer = null; // v1.3.77
  // v1.3.42 : thème de fin — victoire = arpège montant, défaite = sting ; combo remis à 0
  if (stats.completed) musicVictory();
  else musicSting();
  setMusicCombo(0);
  stopRhythmGroove();
  const sr = Boolean(app.game && app.game.speedrun); // v1.3.19 : mode speedrun actif sur cette partie
  // v1.3.44/v1.3.54 : records isolés par difficulté — clé "mode:levelId" avec le mode RÉELLEMENT joué
  const runMode = (app.game && app.game.mode) || app.save.difficulty;
  const linesCount = Math.max(1, Math.min(Math.floor(level.lines) || 1, 10000)); // v1.3.78 : nb de lignes du niveau, borné (anti-triche par niveau côté règles)
  const isReplay = !!(app.game && app.game.replayPlay); // v1.3.79 : un replay ne renvoie RIEN au classement
  let replayHashHex = null; // v1.3.79 : hash du replay soumis avec les entrées (#30)
  if (stats.completed && !isReplay && app.game && app.game.replay) {
    const runSeed = Number.isFinite(Number(level.seed)) ? (Number(level.seed) >>> 0) : levelSeed(level.id, runMode);
    const rep = { seed: runSeed, mode: runMode, lines: linesCount, score: stats.score, timeMs: stats.timeMs || 0, taps: (app.game.replay.taps || []).slice(0, 10000), dailyDate: level.dailyDate || undefined, rhythm: app.game.replay.rhythm === 1 ? 1 : 0, pacing: app.game.replay.pacing === 1 ? 1 : 0, modifier: app.game.replay.modifier || '' };
    replayHashHex = await replayHash(rep);
    rep.hash = replayHashHex;
    store.setReplay(runMode, level.id, rep); // v1.3.79 : replay local du meilleur run
    app.lastRun = { mode: runMode, levelId: level.id };
  }
  if (!isReplay && app.game && app.game.replay) { // v1.3.90 : historique des 10 dernières parties (menu 🎞 Replays)
    const runSeed = Number.isFinite(Number(level.seed)) ? (Number(level.seed) >>> 0) : levelSeed(level.id, runMode);
    store.pushReplay({ seed: runSeed, mode: runMode, levelId: level.id, levelName: level.name, score: stats.score, timeMs: stats.timeMs || 0, completed: !!stats.completed, reason: stats.reason || '', lines: linesCount, taps: (app.game.replay.taps || []).slice(0, 10000), carId: app.save.skin || 'default', playerName: app.save.pseudo || 'Pilote', perfectCount: stats.perfects || 0, comboMax: stats.bestCombo || app.game.bestCombo || 0, dailyDate: level.dailyDate || undefined, rhythm: app.game.replay.rhythm === 1 ? 1 : 0, pacing: app.game.replay.pacing === 1 ? 1 : 0, modifier: app.game.replay.modifier || '' });
    app.lastShareReplay = store.listReplays()[0];
  }
  const usedContinue = app.continuesThisRun > 0;
  const plausible = scoreIsPlausible(level, stats);
  const firstClear = !!stats.completed && !level.daily && !store.getBest(runMode, level.id) && !store.isCleared(level.id);
  const prevBest = store.getBest(runMode, level.id);
  const isRecord = !isReplay && !usedContinue && plausible ? store.setBest(runMode, level.id, stats.score) : false; // un replay, un continuer ou un score impossible ne deviennent pas le record
  const isTimeRecord = stats.completed && !isReplay ? store.setBestTime(runMode, level.id, stats.timeMs || 0) : false; // v1.3.77 + v1.3.90 : pas en replay
  if ((isRecord || isTimeRecord) && app.game && typeof app.game.celebrateRecord === 'function') {
    app.game.celebrateRecord();
  }
  if (!isReplay) store.addTotals({ runs: 1, perfects: stats.perfects, overtakes: stats.overtakes || 0 }); // v1.3.90
  // v1.3.17 : niveau "terminé" = partie complétée en entier (débloque l'achat du suivant)
  if (stats.completed && !isReplay && !level.daily) store.markCleared(level.id); // v1.3.77 + v1.3.90 ; Course du Jour hors campagne
  // v1.3.35 : étoiles du niveau (1 terminé / 2 si >=60% PARFAIT / 3 full parfait) — on garde le max
  const stars = stats.completed ? starsFor(stats) : 0;
  if (!isReplay && stars > (app.save.stars[level.id] || 0)) store.setStars(level.id, stars); // v1.3.90
  // v1.3.35 : paliers Survie ∞ — pièces à chaque palier de lignes, skin or + médaille à 50
  if (!isReplay && level.endless) { // v1.3.90
    const prevBest = app.save.endlessBest || 0;
    const nowLines = Math.max(prevBest, stats.lines || 0);
    if (nowLines > prevBest) {
      store.setEndlessBest(nowLines);
      for (const ms of endlessMilestones(prevBest, nowLines)) {
        store.addCoins('auto', ms.coins);
        toast(`🏁 Survie ∞ : palier ${ms.m} lignes atteint ! +${ms.coins} 🪙`);
        if (ms.skin) {
          store.grantSkin('endless_or');
          store.setTrophy(99);
          toast('🏆 50 lignes en Survie ∞ : voiture « Survie d’or » + médaille débloquées ! 🎉');
        }
      }
      refreshCoins();
    }
  }
  if (!isReplay) checkAchievements(stats, level); // v1.3.90
  logEvent('game_over', { score: stats.score, level: level.id, mode: app.save.difficulty, completed: !!stats.completed, reason: stats.reason });
  // v1.3.37 : envoi UNIQUEMENT si compte Google lié (uid) — l'accès anonyme au classement est retiré
  // (règles RTDB v1.3.37 : auth != null requis ; leaderboard.submitScore refuse sinon et garde en local)
  // v1.3.71 : promesse d'envoi conservée pour ATTENDRE la fin de l'écriture avant de lire le rang
  let submitP = null;
  const modBlocksLb = modifierScoreAffecting(app.runModifier);
  const scoreBoard = !isReplay && !usedContinue && plausible && canSubmitToLeaderboard(app.save);
  if (scoreBoard && !modBlocksLb && level.daily) {
    const day = level.dailyDate || utcDayKey();
    submitP = leaderboard
      .submitDailyScore(day, { pseudo: app.save.pseudo, uid: app.save.uid || '', score: stats.score, level: level.name, levelId: DAILY_LEVEL_ID, mode: runMode, date: Date.now(), day, avgMs: avgReaction(stats) ?? undefined, lines: linesCount, misses: stats.misses || 0, biasMs: biasReaction(stats) ?? undefined, hash: replayHashHex ?? undefined }, getAuthToken())
      .then(() => {
        const st2 = leaderboard.getLbStatus();
        if (st2 && st2.writeError) toast(`⚠️ Envoi refusé : ${st2.writeError}`);
      })
      .catch(() => {});
  } else if (scoreBoard && !modBlocksLb) { // score en ligne : pas de continuer, pas de score impossible, aides déjà filtrées par canSubmitToLeaderboard
    // v1.3.19 : en speedrun le score est un temps -> pas de classement global (record local bestTime)
    submitP = leaderboard
      // v1.3.32 : uid + jeton -> règles RTDB vérifient uid == auth.uid (anti-usurpation)
      .submitScore({ pseudo: app.save.pseudo, uid: app.save.uid || '', score: stats.score, level: level.name, levelId: level.id, mode: app.save.difficulty, date: Date.now(), avgMs: avgReaction(stats) ?? undefined, lines: linesCount, misses: stats.misses || 0, biasMs: biasReaction(stats) ?? undefined, hash: replayHashHex ?? undefined }, getAuthToken()) // v1.3.48 : avgMs ; v1.3.78 : lines/misses/biasMs ; v1.3.79 : hash du replay (#30)
      .then(() => {
        // v1.3.70 : si le serveur refuse l'écriture (403…), on le dit tout de suite
        const st2 = leaderboard.getLbStatus();
        if (st2 && st2.writeError) toast(`⚠️ Envoi refusé : ${st2.writeError}`);
      })
      .catch(() => {});
    // v1.3.81 #25 : le score est aussi envoyé à la saison hebdomadaire (reset lundi, weekKey)
    leaderboard.submitSeason(weekKey(), { pseudo: app.save.pseudo, uid: app.save.uid || '', score: stats.score, level: level.name, levelId: level.id, mode: app.save.difficulty, date: Date.now(), lines: linesCount }, getAuthToken()).catch(() => {});
    submitGameCenterScore(stats.score, app.save.difficulty).catch(() => {});
  }
  // v1.3.68 : si le résultat n'est PAS envoyé au classement en ligne, on dit POURQUOI (sinon « mon score n'apparaît pas »)
  if (!isReplay && usedContinue) toast('Continuer utilisé : score hors classement, défi du jour non validé. Le chrono compte les +2 s.');
  else if (!isReplay && !plausible) toast('Score hors limites : pas envoyé au classement.');
  else if (!isReplay && modBlocksLb) toast('Modificateur de score : résultat gardé en local, hors classement en ligne');
  else if (!isReplay && !canSubmitToLeaderboard(app.save)) {
    if (app.save.training) toast('🎓 Mode entraînement : résultat gardé en local, hors classement en ligne');
    else if (app.save.windowLevel && app.save.windowLevel !== 'standard') toast('♿ Fenêtres ' + app.save.windowLevel + ' actives : hors classement en ligne');
    else if (app.save.latencyOffsetMs) toast('🎚️ Calibration latence active : hors classement en ligne');
    else if (app.save.wideWindows) toast('♿ Fenêtres élargies actives : résultat gardé en local, hors classement en ligne');
    else if (!app.save.uid) toast('🏆 Pour apparaître dans le classement, connecte Google depuis le bouton Classement — ce résultat y sera envoyé et lié à ton compte');
  }
  let submitSrP = null;
  if (stats.completed && !isReplay && !level.daily && plausible && canSubmitToLeaderboard(app.save)) { // le chrono part même après un continuer : les +2 s sont dans le temps
    if (!modBlocksLb) {
    // v1.3.31 : classement speedrun dédié (nœud /speedrun/<levelId>, temps en ms, tri croissant)
    submitSrP = leaderboard
      .submitSpeedrun(level.id, { pseudo: app.save.pseudo, uid: app.save.uid || '', timeMs: stats.timeMs || 0, level: level.name, levelId: level.id, mode: runMode, date: Date.now(), lines: linesCount, avgMs: avgReaction(stats) ?? undefined, misses: stats.misses || 0, score: stats.score, biasMs: biasReaction(stats) ?? undefined, hash: replayHashHex ?? undefined }, getAuthToken()) // v1.3.54 : mode réel ; v1.3.78 : champs de départage ; v1.3.79 : hash replay
      .catch(() => {});
    }
  }
  // v1.3.70/77 : place du joueur au classement avec le score ET le temps du run (mode unique)
  (async () => {
    const el = $('#over-rank');
    if (!el) return;
    el.textContent = '';
    if (!canSubmitToLeaderboard(app.save) || !plausible) return; // le toast d'éligibilité explique déjà pourquoi
    try {
      const key = leaderboard.playerKey({ uid: app.save.uid, pseudo: app.save.pseudo });
      const modeName = (DIFFICULTIES.find((d) => d.id === runMode) || {}).name || runMode;
      // v1.3.71 : attendre la fin des envois (POST + éventuel flush file) AVANT de lire
      if (submitP) await submitP;
      if (submitSrP) await submitSrP;
      const readRank = async () => {
        const all = await leaderboard.getAll(runMode);
        const arr = leaderboard.dedupeByPlayer(leaderboard.filterLevel(all, String(level.id)), 'score').sort((a, b) => leaderboard.compareEntries(a, b, 'score')); // v1.3.78 : départage des égalités (avgMs, timeMs, misses, date)
        return arr.findIndex((e) => leaderboard.playerKey(e) === key);
      };
      const readTimeRank = async () => {
        const srAll = await leaderboard.getSpeedrunAll();
        const sarr = leaderboard.dedupeByPlayer(leaderboard.filterLevel(srAll, String(level.id)).filter((e) => !e.mode || e.mode === runMode), 'speedrun').sort((a, b) => leaderboard.compareEntries(a, b, 'time')); // v1.3.78 : départage égalités de temps (avgMs -> score -> misses -> date)
        return sarr.findIndex((e) => leaderboard.playerKey(e) === key);
      };
      let i = -1;
      if (!usedContinue) { try { i = await readRank(); } catch { i = -1; } }
      if (!usedContinue && i < 0) { // v1.3.71 : 2e lecture après 1,2 s (propagation) avant le repli
        await new Promise((r) => setTimeout(r, 1200));
        try { i = await readRank(); } catch { i = -1; }
      }
      let j = -1;
      if (stats.completed) { try { j = await readTimeRank(); } catch { j = -1; } }
      const st2 = leaderboard.getLbStatus();
      const parts = [];
      if (usedContinue) parts.push('🏁 score hors classement (Continuer utilisé)');
      else if (i >= 0) parts.push(`🏁 ${stats.score} pts → #${i + 1} au classement — ${level.name} (${modeName})`);
      else if (st2 && st2.writeError) parts.push(`⚠️ envoi refusé par le serveur — hors classement en ligne (${st2.writeError})`);
      else parts.push('🏁 score pas encore visible en ligne (local ?) — ouvre le classement');
      if (stats.completed) parts.push(j >= 0 ? `⏱ ${fmtTime((stats.timeMs || 0) / 1000)} → #${j + 1} au classement speedrun — ${level.name} (${modeName})` : '⏱ temps pas encore visible en ligne…');
      const full = parts.join(' · ') + (leaderboard.isOnline() ? '' : ' — classement local (envoyé à la reconnexion)');
      if (i >= 0 && i < 3 && !isReplay) store.setMedal(runMode, level.id, i + 1); // v1.3.81 #22 : médaille selon le rang (top 3)
      app.lastShare = { score: stats.score, timeMs: stats.timeMs || 0, levelName: level.name, modeName, rank: i >= 0 ? i + 1 : 0 }; // v1.3.81 #18
      updateTier(); // v1.3.81 #23
      if (app.lastShareCard && i >= 0 && i < 3) app.lastShareCard.badge = app.lastShareCard.isRecord ? app.lastShareCard.badge : `Podium #${i + 1}`;
      if (i >= 0 && !overReducedMotion(app.save, prefersReducedMotion())) { // v1.3.81 #18 : le rang compte jusqu'à #N (animation courte)
        const target = i + 1;
        let curN = Math.max(1, target - 8);
        el.textContent = full.replace(`#${target}`, `#${curN}`);
        const iv = setInterval(() => {
          curN++;
          if (curN >= target) { clearInterval(iv); el.textContent = full; }
          else el.textContent = full.replace(`#${target}`, `#${curN}`);
        }, 70);
      } else {
        el.textContent = full;
      }
    } catch { /* lecture KO -> on laisse vide */ }
  })();
  pushCloud();
  const coinStats = { ...stats, score: Number.isFinite(stats.baseScore) ? stats.baseScore : stats.score }; // v1.3.108 : pièces hors bonus Fever
  let coins = coinsForResult(coinStats, level, stats.completed);
  let clearBonus = 0;
  if (firstClear) {
    clearBonus = firstClearBonus(level);
    coins += clearBonus;
  }
  // v1.3.36 : événement week-end — TOUTES les pièces de la partie sont doublées samedi/dimanche
  const weMult = weekendCoinMultiplier();
  if (weMult > 1) coins = Math.round(coins * weMult);
  const coinMul = modifierCoinMul(app.runModifier);
  if (coinMul > 1) coins = Math.round(coins * coinMul);
  // v1.3.48 : récompense selon le taux de réaction du résultat (avg ms + précision)
  const rb = reactionBonus(coins, stats);
  if (rb.coins > 0) coins += rb.coins;
  const perfectClear = !!stats.completed && isPerfectClear(stats);
  if (!isReplay && perfectClear) store.setTrophy(level.id); // v1.3.90
  if (!isReplay && coins > 0) { // v1.3.90
    store.addCoins(app.save.difficulty, coins);
    sfx.coin();
  }
  app.lastChest = null;
  if (!isReplay) {
    const chestState = store.getChest();
    const rolled = rollChest(mulberry32(((stats.score || 1) ^ (Date.now() & 0xffff) ^ ((chestState.pity + 1) * 997)) >>> 0), chestState.pity);
    store.setChest({ pity: rolled.pity, opened: chestState.opened + (rolled.awarded ? 1 : 0), lastCoins: rolled.coins, lastKind: rolled.kind });
    if (rolled.awarded) {
      store.addCoins(app.save.difficulty, rolled.coins);
      app.lastChest = rolled;
    }
  }
  const bankBtn = $('#btn-bank-combo');
  if (bankBtn) bankBtn.classList.add('hidden');
  const hudBank = $('#hud-bank');
  if (hudBank) hudBank.classList.add('hidden');
  if (!isReplay && level.daily) {
    store.noteDailyScore(stats.score);
    if (stats.completed && !usedContinue) {
      const dailyRes = store.finishDailyTrack(stats.score);
      refreshCoins();
      if (dailyRes.reward > 0) toast(`📅 Course du Jour terminée : +${dailyRes.reward} 🪙 · série 🔥 ${dailyRes.streak}`);
      else toast(`📅 Course du Jour · série 🔥 ${dailyRes.streak}`);
    }
  }
  const prevSeasonXp = store.getSeason().xp;
  let gainedSeasonXp = 0;
  if (!isReplay) {
    const seasonXp = xpForRun(stats, {
      feverTriggered: !!stats.feverTriggered,
      dailyCompleted: !!(level.daily && stats.completed && !usedContinue),
      ghost: !!(app.ghostChallenge && !isReplay),
    });
    if (seasonXp > 0) {
      store.addSeasonRunXp(seasonXp);
      gainedSeasonXp = seasonXp;
      toast(`🎫 Passe de Route : +${seasonXp} XP`);
    }
  }
  const nextSeasonXp = store.getSeason().xp;
  $('#hud-coins').textContent = `${cur(app.save.difficulty).icon} ${store.getWallet(app.save.difficulty)}`;
  // défi du jour (même défi pour tous, dérivé de la date)
  const dc = dailyChallenge();
  if (!isReplay && !usedContinue && plausible && !store.isChallengeDone(dc.id) && app.save.difficulty === dc.mode && level.id === dc.levelId) { // un continuer ne valide pas le défi
    let ok = false;
    if (dc.kind === 'score') ok = stats.score >= dc.target;
    else if (dc.kind === 'perfects') ok = stats.perfects >= dc.target;
    else if (dc.kind === 'combo') ok = stats.bestCombo >= dc.target;
    else if (dc.kind === 'overtakes') ok = (stats.overtakes || 0) >= dc.target;
    else if (dc.kind === 'complete') ok = !!stats.completed;
    else if (dc.kind === 'nomiss') ok = !!stats.completed && (stats.misses || 0) === 0 && (stats.lines || 0) >= dc.target; // v1.3.81 #14
    else if (dc.kind === 'maxcombo') ok = (stats.bestCombo || 0) >= dc.target; // v1.3.81 #14
    if (ok) {
      store.markChallengeDone(dc.id);
      store.addCoins(dc.mode, dc.reward);
      refreshCoins();
      toast(`🎯 Défi du jour réussi : « ${dc.label} » → +${dc.reward} ${cur(dc.mode).icon}`);
      if (canSubmitToLeaderboard(app.save)) { // v1.3.45 : idem (wideWindows exclu aussi)
        // v1.3.37 : idem — défi du jour réservé aux comptes Google connectés
        leaderboard.submitChallengeScore(dc.id, { pseudo: app.save.pseudo, uid: app.save.uid || '', score: stats.score, mode: dc.mode, date: Date.now() }, getAuthToken()).catch(() => {});
      }
      pushCloud();
    }
  }
  // quêtes de la semaine (progression cumulée)
  const doneQuests = isReplay ? [] : store.addQuestProgress({ // v1.3.90
    runs: 1,
    perfects: stats.perfects,
    overtakes: stats.overtakes || 0,
    score: stats.score,
    complete: stats.completed ? 1 : 0,
  });
  for (const q of doneQuests) {
    store.addCoins('auto', q.reward);
    refreshCoins();
    toast(`✅ Quête terminée : « ${q.label} » → +${q.reward} 🪙`);
  }
  const reason = stats.reason;
  const overBadge = $('#over-supporter');
  if (overBadge) overBadge.classList.toggle('hidden', !store.isSupporter());
  $('#over-title').textContent = stats.completed
    ? `⏱ ${fmtTime((stats.timeMs || 0) / 1000)} — Niveau terminé !`
    : reason === 'traffic'
      ? '🚦 Bloqué dans les bouchons !'
      : reason === 'oncoming' // v1.3.76 : voiture de face (resté à gauche)
        ? '💥 Voiture de face ! Reviens à droite avec →'
        : `💥 ${maxMissesFor(app.save.difficulty)} ratés !`;
  $('#over-record').classList.toggle('hidden', !isRecord && !isTimeRecord);
  $('#over-trophy').classList.toggle('hidden', !perfectClear);
  const scoreLabel = document.querySelector('#screen-over .score-label');
  $('#over-score').textContent = '0';
  if (scoreLabel) scoreLabel.textContent = 'points';
  const ot = $('#over-time'); // v1.3.77 : mode unique — score + chrono affichés tous les deux
  if (ot) ot.textContent = `⏱ ${fmtTime((stats.timeMs || 0) / 1000)}${isTimeRecord ? ' — 🏆 nouveau record !' : ''}`;
  const avg = avgReaction(stats);
  const bias = biasReaction(stats); // v1.3.78 : indicateur signé ±ms (trop tôt / trop tard)
  $('#over-stats').innerHTML = `
    <div><b>${stats.perfects}</b><span>Parfaits</span></div>
    <div><b>${stats.goods}</b><span>Bien</span></div>
    <div><b>${stats.passables}</b><span>OK</span></div>
    <div><b>${stats.misses}/${maxMissesFor(app.save.difficulty)}</b><span>Manquées</span></div>
    <div><b>${stats.overtakes || 0}</b><span>Dépassements</span></div>
    <div><b>${avg !== null ? avg + ' ms' : '—'}${bias !== null && avg !== null ? ` <small>(${bias < 0 ? '−' : '+'}${Math.abs(bias)} ms ${bias < 0 ? 'trop tôt' : 'trop tard'})</small>` : ''}</b><span>Réaction moy.</span></div>
    <div><b>${accuracy(stats)} %</b><span>Précision</span></div>
    ${level.endless
      ? `<div><b>${stats.lines || 0}</b><span>Lignes (record ${Math.max(app.save.endlessBest || 0, stats.lines || 0)})</span></div>`
      : `<div><b>${stars > 0 ? '⭐'.repeat(stars) : '—'}</b><span>Étoiles du niveau</span></div>`}`;
  const btnReplay = $('#btn-replay'); // v1.3.79 : bouton « voir le replay » si un replay existe pour ce niveau
  if (btnReplay) btnReplay.classList.toggle('hidden', isReplay || !(stats.completed && app.lastRun && store.getReplay(app.lastRun.mode, app.lastRun.levelId))); // v1.3.90 : pas de bouton replay pendant un replay
  const btnShareReplay = $('#btn-share-replay');
  if (btnShareReplay) btnShareReplay.classList.toggle('hidden', isReplay || !(app.lastShareReplay && app.lastShareReplay.taps && app.lastShareReplay.taps.length));
  const btnChallenge = $('#btn-challenge-friend');
  if (btnChallenge) btnChallenge.classList.toggle('hidden', isReplay || !(app.lastShareReplay && app.lastShareReplay.taps && app.lastShareReplay.taps.length));
  const ghostCard = $('#over-ghost');
  const ghostRetry = $('#btn-ghost-retry');
  const ghostSend = $('#btn-ghost-send');
  const isGhost = !!(app.ghostChallenge && !isReplay);
  if (ghostCard) {
    ghostCard.classList.toggle('hidden', !isGhost);
    if (isGhost) {
      const verdict = evaluateGhostDuel(stats.score, app.ghostChallenge.score, app.ghostChallenge.playerName);
      const title = $('#over-ghost-title');
      const vs = $('#over-ghost-vs');
      if (title) title.textContent = verdict.title;
      if (vs) {
        vs.innerHTML = `<div><b>${verdict.playerScore}</b><span>Toi</span></div><div><b>${verdict.ghostScore}</b><span>👻 ${escapeHtml(verdict.ghostName)}</span></div>`;
      }
      ghostCard.classList.toggle('victory', verdict.outcome === 'victory');
      ghostCard.classList.toggle('defeat', verdict.outcome === 'defeat');
      ghostCard.classList.toggle('tie', verdict.outcome === 'tie');
    }
  }
  if (ghostRetry) ghostRetry.classList.toggle('hidden', !isGhost);
  if (ghostSend) ghostSend.classList.toggle('hidden', !isGhost || !(app.lastShareReplay && app.lastShareReplay.taps && app.lastShareReplay.taps.length));
  const ci = cur(app.save.difficulty).icon;
  const coinsTail =
    (firstClear ? ` (dont +${clearBonus} ${ci} de premier clear ! 🎉)` : '') +
    (perfectClear ? ` — 🥇 FULL PARFAIT ! +${perfectClearBonus(level)} ${ci} et médaille du niveau !` : '') +
    (rb.pct > 0 ? ` — ⚡ réactivité +${rb.pct}% (${rb.avgMs} ms moy., ${rb.acc}%)` : '') + // v1.3.48
    (weMult > 1 ? ` — 🎉 week-end : pièces ×${weMult} !` : '');
  $('#over-coins').textContent = `+0 ${ci} gagnées` + coinsTail;
  const reduced = overReducedMotion(app.save, prefersReducedMotion());
  const modeNameCard = (DIFFICULTIES.find((d) => d.id === runMode) || {}).name || runMode;
  const skin = findSkin(app.save.skin) || findSkin('default');
  app.lastShareCard = {
    pseudo: app.save.pseudo || 'Pilote',
    playerName: app.save.pseudo || 'Pilote',
    levelName: level.name,
    modeName: modeNameCard,
    score: stats.score,
    avgMs: avg,
    perfectPct: perfectPercent(stats),
    comboMax: stats.bestCombo || 0,
    fever: !!stats.feverTriggered,
    carId: app.save.skin || 'default',
    skin,
    badge: isRecord || isTimeRecord ? '🏆 Record perso' : (store.getMedal(runMode, level.id) ? `Podium #${store.getMedal(runMode, level.id)}` : ''),
    isRecord: !!(isRecord || isTimeRecord),
  };
  const nextRankEl = $('#over-next-rank');
  if (nextRankEl) {
    nextRankEl.classList.add('hidden');
    nextRankEl.textContent = '';
  }
  setTimeout(() => {
    refreshCoins();
    if (app.sharedReplay) {
      const banner = $('#replay-banner-text');
      if (banner) banner.textContent = `${app.sharedReplay.playerName || 'Pilote'} · ${level.name} · ${stats.score || 0} pts · terminé`;
      return;
    }
    const chromeEnd = $('#replay-chrome');
    if (chromeEnd) chromeEnd.classList.add('hidden');
    show('screen-over');
    presentOverRetention({
      stats,
      coins,
      coinsTail,
      ci,
      reduced,
      prevSeasonXp,
      nextSeasonXp,
      gainedSeasonXp,
      isRecord: !!(isRecord || isTimeRecord),
      runMode,
      level,
      prevBest,
      chest: app.lastChest || null,
    });
    // v1.3.90 : plus de compte à rebours auto — avance manuelle via « ▶ Niveau suivant » (bouton) ou Niveaux/Menu
    if (isReplay) $('#over-title').textContent = '▶ Replay terminé';
    else if (app.ghostChallenge) {
      const verdict = evaluateGhostDuel(stats.score, app.ghostChallenge.score, app.ghostChallenge.playerName);
      $('#over-title').textContent = `👻 Défi Fantôme — ${verdict.title}`;
      const bn = $('#btn-over-next');
      if (bn) bn.classList.add('hidden');
    } else {
      const next = level.daily ? null : (level.special ? SPECIAL_LEVELS.find((l) => l.prevSpecial === level.id) : LEVELS.find((l) => l.id === level.id + 1));
      const bn = $('#btn-over-next');
      if (bn) bn.classList.toggle('hidden', !(stats.completed && next));
    }
  }, OVER_SHOW_DELAY_MS);
}

function showNextRankCallout(payload) {
  const el = $('#over-next-rank');
  if (!el || !payload || !payload.text) return;
  el.textContent = payload.text;
  el.classList.remove('hidden');
  el.dataset.kind = payload.kind || '';
}

async function fillNextRankCallout({ stats, isRecord, runMode, level }) {
  try {
    const key = leaderboard.playerKey({ uid: app.save.uid, pseudo: app.save.pseudo });
    const all = await leaderboard.getAll(runMode);
    const arr = leaderboard.dedupeByPlayer(leaderboard.filterLevel(all, String(level.id)), 'score').sort((a, b) => leaderboard.compareEntries(a, b, 'score'));
    const i = arr.findIndex((e) => leaderboard.playerKey(e) === key);
    const payload = nextRankDelta({
      score: stats.score,
      entries: arr.map((e) => ({ score: e.score, key: leaderboard.playerKey(e) })),
      rank: i >= 0 ? i + 1 : 0,
      playerKey: key,
      isRecord,
    });
    showNextRankCallout(payload);
  } catch {
    showNextRankCallout(nextRankDelta({ score: stats.score, entries: [], isRecord }));
  }
}

function presentOverRetention(ctx) {
  cancelOverAnims();
  const reduced = !!ctx.reduced;
  const scoreEl = $('#over-score');
  const coinsEl = $('#over-coins');
  const scorePlan = countUpPlan({ from: 0, to: ctx.stats.score || 0, durationMs: 780, reduced });
  animateCount(scoreEl, scorePlan);
  const coinsPlan = countUpPlan({ from: 0, to: ctx.coins || 0, durationMs: 700, reduced });
  app.lastOverCoinsText = `+${ctx.coins || 0} ${ctx.ci} gagnées${ctx.coinsTail || ''}`;
  animateCount(coinsEl, coinsPlan, (n) => `+${n} ${ctx.ci} gagnées${ctx.coinsTail || ''}`);

  const xpPlan = xpAnimPlan({ prevXp: ctx.prevSeasonXp, nextXp: ctx.nextSeasonXp, reduced });
  const fill = $('#over-xp-fill');
  const tierEl = $('#over-xp-tier');
  const metaEl = $('#over-xp-meta');
  const xpBox = $('#over-xp');
  const seasonBtn = $('#btn-over-season');
  if (tierEl) tierEl.textContent = `Palier ${xpPlan.toTier}/${SEASON_TIERS}`;
  if (metaEl) {
    metaEl.textContent = xpPlan.gained > 0
      ? `+${xpPlan.gained} XP · ${xpPlan.to.into}/${xpPlan.to.need || xpPlan.to.into || 0}`
      : `${xpPlan.to.into}/${xpPlan.to.need || 0} XP`;
  }
  if (xpBox) xpBox.classList.toggle('tier-up', xpPlan.tierUp);
  animateXpBar(fill, xpPlan);
  const ready = listClaimableRewards(store.getSeason(), store.getSeasonUnlocks(), { supporter: store.isSupporter() });
  if (seasonBtn) {
    seasonBtn.classList.toggle('hidden', ready.length === 0);
    seasonBtn.textContent = ready.length > 1 ? `🎁 ${ready.length} récompenses à réclamer` : '🎁 Récompense à réclamer';
  }
  fillNextRankCallout(ctx);

  const so = $('#over-soclose');
  const soLabel = $('#over-soclose-label');
  const soFill = $('#over-soclose-fill');
  const soHint = $('#over-soclose-hint');
  const progress = soCloseProgress(ctx.stats && ctx.stats.score, ctx.prevBest);
  if (so) {
    const showSo = !progress.hidden && !progress.beat;
    so.classList.toggle('hidden', !showSo);
    if (showSo) {
      if (soLabel) soLabel.textContent = progress.label;
      if (soFill) soFill.style.width = `${Math.min(100, progress.pct)}%`;
      if (soHint) soHint.textContent = progress.hint || progress.goalLabel;
    }
  }

  const chestEl = $('#over-chest');
  const chestBody = $('#over-chest-body');
  const chest = ctx.chest;
  if (chestEl) {
    chestEl.classList.toggle('hidden', !(chest && chest.awarded));
    chestEl.classList.toggle('reveal', !!(chest && chest.awarded && !reduced));
    if (chest && chest.awarded && chestBody) {
      const kind = chest.jackpot ? 'JACKPOT' : chest.kind === 'medium' ? 'Beau coffre' : 'Petit coffre';
      if (reduced) chestBody.textContent = `${kind} : +${chest.coins} 🪙`;
      else {
        chestBody.textContent = 'Ouverture…';
        setTimeout(() => {
          if (chestBody) chestBody.textContent = `${kind} : +${chest.coins} 🪙`;
        }, 420);
      }
    }
  }
}

on('btn-mod-skip', 'click', () => {
  const level = app.pendingModLevel;
  hideModifierPicker();
  if (level) {
    app.pendingRunOpts = { modReady: true, modifier: null };
    startLevel(level);
  }
});

on('btn-bank-combo', 'pointerdown', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (app.game && app.game.running && !app.game.replayPlay) app.game.bankCombo();
  updateBankHud(app.game);
});

export function skipOverAnims() {
  cancelOverAnims();
  const scoreEl = $('#over-score');
  const coinsEl = $('#over-coins');
  if (scoreEl && app.lastShareCard) scoreEl.textContent = String(app.lastShareCard.score || 0);
  if (coinsEl && app.lastOverCoinsText) coinsEl.textContent = app.lastOverCoinsText;
  const chestBody = $('#over-chest-body');
  if (chestBody && app.lastChest && app.lastChest.awarded) {
    const kind = app.lastChest.jackpot ? 'JACKPOT' : app.lastChest.kind === 'medium' ? 'Beau coffre' : 'Petit coffre';
    chestBody.textContent = `${kind} : +${app.lastChest.coins} 🪙`;
  }
}

export { retryRestartPlan };

export function togglePause(force) {
  if (!app.game || !app.game.running) return;
  app.game.paused = force !== undefined ? force : !app.game.paused;
  const ov = $('#pause-overlay');
  if (ov) ov.classList.toggle('active', app.game.paused);
  if (app.game.paused) {
    pauseAudio();
    if (app.game.rhythm) app.game.rhythm.paused = true;
  } else {
    resumeAudio();
    if (app.game.rhythm) app.game.rhythm.paused = false;
  }
}

export function loop(t) {
  app.rafId = requestAnimationFrame(loop);
  const dt = clampDt(app.lastT ? (t - app.lastT) / 1000 : 0);
  app.lastT = t;
  if (app.game && app.currentScreen === 'screen-game' && !document.hidden) {
    if (!app.replayScrubbing) {
      const rate = app.game.replayPlay ? (app.replayRate || 1) : 1;
      let remain = dt * rate;
      while (remain > 1e-6 && app.game.running) {
        const step = clampDt(remain);
        app.game.update(step);
        remain -= step;
      }
    }
    app.game.render();
    updateFeverHud(app.game);
    updateGhostHud(app.game);
    updateBankHud(app.game);
    if (app.game.replayPlay && typeof app.onReplayFrame === 'function') app.onReplayFrame();
    else if (app.game.replayPlay) {
      const bar = $('#rp-progress');
      const play = app.game.replayPlay;
      const last = (play.taps && play.taps.length) ? (play.taps[play.taps.length - 1].t || 0) : 0;
      const dur = Math.max(1, last + 800);
      const now = Math.min(dur, (app.game.time || 0) * 1000);
      if (bar && !app.replayScrubbing) bar.value = String(Math.round((now / dur) * 1000));
    }
  }
  if (app.tut && app.currentScreen === 'screen-game') app.tut.tick();
  // v1.3.36 / v1.3.119 : aperçus boutique/garage — rAF seulement écran ouvert, onglet visible, hors reduced-motion
  stepPreviewAnims(app.previewAnims, app.currentScreen, document.hidden, previewReducedMotion(app.save), t / 1000);
}
