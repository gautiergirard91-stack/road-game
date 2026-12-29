import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, PACKS, SOUND_PACKS } from './data.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor } from './audio.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { startLevel, togglePause } from './session.js';
import { renderSettings } from './ui-settings.js';
import { pushCloud } from './cloud-sync.js';

export const canPlayNow = () => app.currentScreen === 'screen-game' && app.game && app.game.running && !app.game.paused && !app.game.tutHold;

// Le swipe vers la gauche est détecté dès 40 px de déplacement (pointermove),

export function noteInputLatency(e) {
  const ts = e && typeof e.timeStamp === 'number' ? e.timeStamp : performance.now();
  const lat = performance.now() - ts; // même origine de temps que performance.now() (navigateurs modernes)
  if (lat >= 0 && lat <= 200) app.inputLatAvg = app.inputLatAvg ? app.inputLatAvg * 0.7 + lat * 0.3 : lat; // timeStamp epoch (vieux Safari) -> ignoré
  return Math.min(120, Math.max(0, app.inputLatAvg));
}

// v1.3.95 : boutons de changement de voie (mode pilote) — tap simple, multi-touch OK avec les zones de tap
on('btn-lane-left', 'pointerdown', (e) => { e.preventDefault(); if (app.game && app.game.running && !app.game.replayPlay) app.game.swipeLeft(); });
on('btn-lane-right', 'pointerdown', (e) => { e.preventDefault(); if (app.game && app.game.running && !app.game.replayPlay) app.game.swipeRight(); });

export function trySwipe(x) {
  if (!app.pointerStart || app.swipeFired) return;
  let dx = x - app.pointerStart.x;
  if (app.save.leftHanded) dx = -dx; // v1.3.82 #8 : mode gaucher inverse le swipe
  const minSwipe = Math.max(16, (app.save.bigTargets ? 25 : 40) - (app.game && app.game.effSpeed > 0 ? app.game.effSpeed * 0.02 : 0)); // v1.3.80 #6 + v1.3.95 : seuil de swipe réduit à haute vitesse (ex. 1000 px/s -> 20 px)
  if (dx < -minSwipe) {
    app.swipeFired = true;
    app.pendingPiloteTap = null;
    if (canPlayNow()) app.game.swipeLeft();
  } else if (dx > minSwipe) {
    app.swipeFired = true; // v1.3.76 : swipe → = retour manuel à droite
    app.pendingPiloteTap = null;
    if (canPlayNow()) app.game.swipeRight();
  }
}

// v1.3.49 : boutons de SOURIS bindables (MouseLeft/Middle/Right)
export const MOUSE_CODES = { 0: 'MouseLeft', 1: 'MouseMiddle', 2: 'MouseRight' };
window.addEventListener('pointerdown', (e) => {
  const mcode = MOUSE_CODES[e.button];
  // capture de touche depuis les Paramètres : un clic souris bind aussi
  if (app.keyCapture && mcode) {
    e.preventDefault();
    const action = app.keyCapture;
    app.keyCapture = null;
    if (store.setKey(action, mcode)) {
      sfx.coin();
      toast(`⌨️ « ${keyLabel(mcode)} » = ${ACTION_NAMES[action] || action}`);
    } else {
      sfx.miss?.();
      toast('Ce bouton est déjà utilisé par une autre action');
    }
    renderSettings();
    return;
  }
  // v1.3.95 : un clic sur un contrôle (ex. boutons de voie) ne déclenche aucune action bindée
  if (e.target.closest && e.target.closest('button, input, select, textarea, a, label')) return;
  // en jeu : un bouton de souris bindé déclenche son action (et bloque le tap de zone pour ce clic)
  if (mcode && app.save.keys && Object.values(app.save.keys).includes(mcode) && app.currentScreen === 'screen-game' && app.game && app.game.running) {
    const action = keyToAction(mcode, !app.save.verticalZones, app.save.keys);
    if (action) {
      e.preventDefault();
      e.stopImmediatePropagation(); // évite le double tap via le handler de zones ci-dessous
      if (action === 'swipe') app.game.swipeLeft();
      else if (action === 'swipeRight') app.game.swipeRight(); // v1.3.76 : retour manuel à droite
      else if (action === 'retry') { if (app.currentLevel) startLevel(app.currentLevel); }
      else app.game.tap(action, false, false, noteInputLatency(e), { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight }); // v1.3.94/95 : latence + position du tap (replay)
    }
  }
}, true); // capture : avant le handler global de zones

// v1.3.52 : en jeu, on bloque le menu contextuel (clic droit souris / appui long) —
// sinon binder le clic droit ouvrirait le menu contextuel Windows au lieu de jouer
window.addEventListener('contextmenu', (e) => {
  if (app.currentScreen === 'screen-game') e.preventDefault();
});

window.addEventListener('pointerdown', (e) => {
  unlockAudio();
  app.pointerStart = { x: e.clientX, y: e.clientY };
  app.pointerLast = app.pointerStart;
  app.swipeFired = false;
  if (!canPlayNow()) return;
  if (e.target.closest('button, input, select, textarea, a, label')) return; // ne pas taper le jeu quand on touche un contrôle
  if (app.game && app.game.replayPlay) return; // v1.3.79 : replay = lecture seule
  // v1.3.21/v1.3.28 : option zones gauche/droite (gauche = AV, droite = AR) au lieu de haut/bas
  const px = app.save.leftHanded ? window.innerWidth - e.clientX : e.clientX; // v1.3.82 #8 : mode gaucher
  const py = app.save.leftHanded ? window.innerHeight - e.clientY : e.clientY;
  const zone = zoneFromPoint(px, py, window.innerWidth, window.innerHeight, !app.save.verticalZones, app.save.bigTargets ? 0.6 : 0.5); // v1.3.80 #6 : zones 60/40 si gros doigts
  const tapPos = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
  // v1.3.103 : en Pilote, un swipe commence toujours par un pointerdown — on ne juge le tap qu'au relâchement
  if (app.game.mode === 'pilote') {
    app.pendingPiloteTap = { zone, lat: noteInputLatency(e), pos: tapPos, atMs: app.game.time * 1000 };
    return;
  }
  app.game.tap(zone, false, false, noteInputLatency(e), tapPos); // v1.3.94/95 : latence compensée + position du tap (marqueurs replay)
});

window.addEventListener('pointermove', (e) => {
  if (!app.pointerStart) return;
  app.pointerLast = { x: e.clientX, y: e.clientY };
  trySwipe(e.clientX);
});

window.addEventListener('pointerup', (e) => {
  trySwipe(e.clientX);
  if (app.pendingPiloteTap && !app.swipeFired && canPlayNow() && app.game && !app.game.replayPlay) {
    app.game.tap(app.pendingPiloteTap.zone, false, false, app.pendingPiloteTap.lat, app.pendingPiloteTap.pos, app.pendingPiloteTap.atMs);
  }
  app.pendingPiloteTap = null;
  app.pointerStart = null;
  app.pointerLast = null;
  app.swipeFired = false;
});

window.addEventListener('pointercancel', () => {
  if (app.pointerLast) trySwipe(app.pointerLast.x);
  app.pendingPiloteTap = null;
  app.pointerStart = null;
  app.pointerLast = null;
  app.swipeFired = false;
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // v1.3.47 : capture d'une touche depuis le menu Paramètres (Échap = annuler)
  if (app.keyCapture) {
    e.preventDefault();
    const action = app.keyCapture;
    app.keyCapture = null;
    if (e.code !== 'Escape') {
      if (store.setKey(action, e.code)) {
        sfx.coin();
        toast(`⌨️ « ${keyLabel(e.code)} » = ${ACTION_NAMES[action] || action}`);
      } else {
        sfx.miss?.();
        toast('Cette touche est déjà utilisée par une autre action');
      }
    }
    renderSettings();
    return;
  }
  const canPlay = canPlayNow();
  // v1.3.75 : on tape dans un champ (pseudo, ami…) -> la touche va au champ, jamais au jeu
  // (avant : preventDefault bloquait le 1er appui, seules les répétitions passaient = « faut rester appuyé »)
  const te = e.target;
  if (te && (te.tagName === 'INPUT' || te.tagName === 'TEXTAREA' || te.tagName === 'SELECT' || te.isContentEditable)) return;
  // v1.3.28 : UNE SEULE action par touche via keyToAction (sinon ArrowLeft = tap AV + swipe
  // quand les zones horizontales sont actives ; le swipe clavier passe sur ArrowDown/KeyS)
  // v1.3.47 : les touches choisies dans Paramètres priment (save.keys)
  let action = keyToAction(e.code, !app.save.verticalZones, app.save.keys);
  if (app.save.leftHanded && action === 'swipe') action = 'swipeRight'; // v1.3.82 #8 : mode gaucher inverse les flèches
  else if (app.save.leftHanded && action === 'swipeRight') action = 'swipe';
  if (action) {
    e.preventDefault();
    if (app.game && app.game.replayPlay && action !== 'retry') return; // v1.3.79 : replay = lecture seule (retry autorisé pour quitter)
    if (action === 'retry') {
      // v1.3.49/v1.3.53 : touche « recommencer » — en jeu (même en pause) ET sur l'écran de fin
      if ((app.currentScreen === 'screen-game' || app.currentScreen === 'screen-over') && app.currentLevel) {
        startLevel(app.currentLevel);
      }
    } else if (canPlay) {
      if (action === 'swipe') app.game.swipeLeft();
      else if (action === 'swipeRight') app.game.swipeRight(); // v1.3.76 : retour manuel à droite
      else app.game.tap(action, false, false, noteInputLatency(e)); // v1.3.94 : latence d'entrée mesurée
    }
  }
  if (e.code === 'KeyP' && app.currentScreen === 'screen-game') togglePause();
  if (e.code === 'Escape' && app.currentScreen === 'screen-game') togglePause();
  if (e.code === 'KeyB' && canPlay && app.game && !app.game.replayPlay) {
    e.preventDefault();
    app.game.bankCombo();
  }
  // v1.3.120 : retry instantané depuis l'écran de fin — R (déjà mappé) et Espace
  if (app.currentScreen === 'screen-over' && app.currentLevel && e.code === 'Space') {
    e.preventDefault();
    startLevel(app.currentLevel);
  }
});

window.addEventListener('resize', () => {
  if (app.game) app.game.resize();
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', () => {
    if (app.game) app.game.resize();
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && app.game && app.game.running && !app.game.paused) togglePause(true);
  else if (document.hidden) pauseAudio();
  else if (app.game && app.game.running && !app.game.paused) resumeAudio();
  // v1.3.37 : on pousse la sauvegarde cloud dès que l'onglet passe en arrière-plan
  if (document.hidden) pushCloud();
});
// v1.3.37 : idem à la fermeture de l'app (keepalive côté cloudsave permet au PUT de partir quand même)
window.addEventListener('pagehide', () => pushCloud());

document.addEventListener('touchmove', (e) => {
  if (app.currentScreen !== 'screen-game') return;
  // v1.3.20 : ne JAMAIS empêcher le touchmove des contrôles (sinon le curseur du tuto
  // est coupé sur mobile et n'atteint pas 100 %)
  if (e.target.closest && e.target.closest('input, button, select, textarea, a, label')) return;
  e.preventDefault();
}, { passive: false });
