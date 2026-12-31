import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, PACKS, SOUND_PACKS } from './data.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor, setAudioOffsetMs as applyAudioOffset, startRhythmGroove, stopRhythmGroove, startCalibMetronome, stopCalibMetronome } from './audio.js';
import { clampAudioOffsetMs, AUDIO_CALIB_BPM, AUDIO_CALIB_TAPS, createAudioCalibSession, recordCalibBeat, recordCalibTap, formatCalibOffsetFr } from './rhythm.js';
import { setHapticsEnabled } from './haptics.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { show, updateSoundBtn, updateMusicBtn, pingServer } from './ui-progress.js';
import { startLevel } from './session.js';
import { levelLabel } from './ui-leaderboard.js';
import { deleteAccount } from './account.js';
import { blockedIds } from './moderation.js';

export const ACCESS_OPTS = [
  { id: 'opt-widewindows', key: 'wideWindows', set: (v) => store.setWideWindows(v), on: 'Fenêtres de timing élargies (accessibilité)', off: 'Fenêtres de timing standard' },
  { id: 'opt-colorblind', key: 'colorblind', set: (v) => store.setColorblind(v), on: 'Symboles ajoutés sur les lignes (mode daltonien)', off: 'Mode standard' },
  { id: 'opt-zones-h', key: 'verticalZones', set: (v) => store.setVerticalZones(v), on: '⬆⬇ Zones haut/bas : haut = roues AV, bas = roues AR', off: '🔀 Zones gauche/droite (défaut) : gauche = roues AV ⬅, droite = roues AR ➡' },
  { id: 'opt-bigtargets', key: 'bigTargets', set: (v) => store.setBigTargets(v), on: '👆 Gros doigts : zones 60/40 + swipe 25 px', off: 'Zones/swipe standard (50/50, 40 px)' }, // v1.3.80 #6
  { id: 'opt-reduceanims', key: 'reduceAnims', set: (v) => store.setReduceAnims(v), on: '✨ Animations réduites (pas de shake/particules/flash)', off: 'Animations standard' }, // v1.3.80 #15
  { id: 'opt-reducefx', key: 'reduceFx', set: (v) => store.setReduceFx(v), on: 'Effets visuels réduits (pas de secousse ni flash intense)', off: 'Effets visuels standard' }, // v1.3.108
  { id: 'opt-highcontrast', key: 'highContrast', set: (v) => store.setHighContrast(v), on: '◼️ Contraste élevé (fond noir, lignes blanches épaisses)', off: 'Thème du niveau' }, // v1.3.80 #16
  { id: 'opt-hitmarker', key: 'hitMarker', set: (v) => store.setHitMarker(v), on: '🎯 Marqueur du 0 ms (flash sous la roue) — HORS classement', off: 'Pas de marqueur 0 ms' }, // v1.3.80 #27
  { id: 'opt-vibrate', key: 'vibrate', set: (v) => { store.setVibrate(v); setHapticsEnabled(v); }, on: '📳 Vibrations haptiques activées', off: 'Vibrations haptiques désactivées' }, // v1.3.82 #7 / v1.3.115
  { id: 'opt-lefty', key: 'leftHanded', set: (v) => store.setLeftHanded(v), on: '🤚 Mode gaucher : zones et swipes inversés', off: 'Mode droitier (défaut)' }, // v1.3.82 #8
  { id: 'opt-training', key: 'training', set: (v) => store.setTraining(v), on: '🎓 Mode entraînement ON (vies infinies, vitesse réglable) — HORS classement', off: 'Mode entraînement OFF' }, // v1.3.82 #1
  { id: 'opt-modsoff', key: 'modsOff', set: (v) => store.setModsOff(v), on: '🎲 Choix de modificateur désactivé', off: 'Choix de modificateur activé' },
  { id: 'opt-bankoff', key: 'bankOff', set: (v) => store.setBankOff(v), on: '💰 Bouton Encaisser masqué', off: 'Bouton Encaisser visible dès combo 10' },
];
export function syncAccessCheckboxes(prefix) {
  for (const o of ACCESS_OPTS) {
    const el = document.getElementById(prefix + o.id);
    if (el) el.checked = !!app.save[o.key];
  }
}
export function wireAccessCheckboxes(prefix) {
  for (const o of ACCESS_OPTS) {
    on(prefix + o.id, 'change', (e) => {
      o.set(e.target.checked);
      toast(e.target.checked ? o.on : o.off);
      syncAccessCheckboxes('s-');
      applyUiPrefs();
    });
  }
}
wireAccessCheckboxes('s-'); // v1.3.47 : menu Paramètres (seul endroit depuis v1.3.56)

// v1.3.80 : applique les préférences UI (#15/#17) au chargement et à chaque changement
export function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}
export function applyUiPrefs() {
  const ts = app.save.textSize === 'large' || app.save.textSize === 'small' ? app.save.textSize : 'medium';
  document.documentElement.dataset.textsize = ts;
  const reduced = !!app.save.reduceAnims || !!app.save.reduceFx || prefersReducedMotion();
  document.body.classList.toggle('reduce-anims', reduced);
  document.body.classList.toggle('reduce-fx', reduced);
  const sel = $('#s-opt-textsize');
  if (sel) sel.value = ts;
  const wl = $('#s-opt-windowlevel'); if (wl) wl.value = app.save.windowLevel || 'standard'; // v1.3.82 #11
  const tsp = $('#s-opt-trainspeed'); if (tsp) tsp.value = String(app.save.trainSpeed || 1); // v1.3.82 #1
  const aoff = $('#s-opt-audio-offset');
  const aoffVal = $('#s-opt-audio-offset-val');
  const offMs = clampAudioOffsetMs(app.save.audioOffsetMs || 0);
  if (aoff) aoff.value = String(offMs);
  if (aoffVal) aoffVal.textContent = `${offMs} ms`;
  setHapticsEnabled(app.save.vibrate !== false);
}
applyUiPrefs();
try {
  const mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', applyUiPrefs);
} catch { /* matchMedia indisponible */ }
on('s-opt-textsize', 'change', (e) => {
  store.setTextSize(e.target.value); // v1.3.80 #17
  applyUiPrefs();
  toast(`Taille du texte : ${e.target.value === 'large' ? 'grand' : e.target.value === 'small' ? 'petit' : 'moyen'}`);
});
on('s-opt-trainspeed', 'change', (e) => { store.setTrainSpeed(Number(e.target.value) || 1); toast(`Vitesse entraînement : ${e.target.value}×`); applyUiPrefs(); }); // v1.3.82 #1
export function applyAudioOffsetSetting(ms) {
  const n = clampAudioOffsetMs(ms);
  store.setAudioOffsetMs(n);
  applyAudioOffset(n);
  const aoff = $('#s-opt-audio-offset');
  const lab = $('#s-opt-audio-offset-val');
  if (aoff) aoff.value = String(n);
  if (lab) lab.textContent = `${n} ms`;
  if (app.game && app.game.access) app.game.access.audioOffsetMs = n;
  if (app.game && app.game.rhythm) app.game.rhythm.offsetMs = n;
  return n;
}
on('s-opt-audio-offset', 'input', (e) => {
  applyAudioOffsetSetting(e.target.value);
});

function paintCalibDots(n) {
  const dots = document.querySelectorAll('#audio-calib-dots span');
  dots.forEach((el, i) => el.classList.toggle('on', i < n));
  const prog = $('#audio-calib-progress');
  if (prog) prog.textContent = `${Math.min(AUDIO_CALIB_TAPS, n)}/${AUDIO_CALIB_TAPS}`;
}

function stopAudioCalib(closeModal) {
  stopCalibMetronome();
  app.audioCalib = null;
  const pulse = $('#audio-calib-pulse');
  if (pulse) pulse.classList.remove('beat');
  if (closeModal) {
    const m = $('#modal-audio-calib');
    if (m) m.classList.add('hidden');
  }
}

function finishAudioCalib() {
  const session = app.audioCalib;
  stopCalibMetronome();
  if (!session) return;
  const ms = applyAudioOffsetSetting(session.offsetMs);
  const summary = $('#audio-calib-summary');
  const hint = $('#audio-calib-hint');
  if (summary) {
    summary.textContent = formatCalibOffsetFr(ms);
    summary.classList.remove('hidden');
  }
  if (hint) hint.textContent = 'Décalage appliqué au groove. Tu peux recommencer ou remettre 0 ms.';
  paintCalibDots(AUDIO_CALIB_TAPS);
}

function startAudioCalib() {
  stopAudioCalib(false);
  unlockAudio();
  app.audioCalib = createAudioCalibSession();
  paintCalibDots(0);
  const summary = $('#audio-calib-summary');
  if (summary) {
    summary.textContent = '';
    summary.classList.add('hidden');
  }
  const hint = $('#audio-calib-hint');
  if (hint) hint.textContent = 'Tape 5 fois au rythme du flash et du clic.';
  const modal = $('#modal-audio-calib');
  if (modal) modal.classList.remove('hidden');
  startCalibMetronome(AUDIO_CALIB_BPM, (_idx, t) => {
    if (!app.audioCalib || app.audioCalib.done) return;
    recordCalibBeat(app.audioCalib, t);
    const pulse = $('#audio-calib-pulse');
    if (pulse) {
      pulse.classList.add('beat');
      setTimeout(() => pulse.classList.remove('beat'), 120);
    }
  });
}

function tapAudioCalib() {
  if (!app.audioCalib || app.audioCalib.done) return;
  if (!app.audioCalib.beats.length) return;
  recordCalibTap(app.audioCalib, performance.now());
  paintCalibDots(app.audioCalib.taps.length);
  const pad = $('#audio-calib-pad');
  if (pad) {
    pad.classList.add('pulse');
    setTimeout(() => pad.classList.remove('pulse'), 90);
  }
  if (app.audioCalib.done) finishAudioCalib();
}

on('btn-audio-calib', 'click', () => {
  sfx.click();
  startAudioCalib();
});
on('audio-calib-pad', 'pointerdown', (e) => {
  e.preventDefault();
  tapAudioCalib();
});
on('btn-audio-calib-retry', 'click', () => {
  sfx.click();
  startAudioCalib();
});
on('btn-audio-calib-reset', 'click', () => {
  sfx.click();
  applyAudioOffsetSetting(0);
  const summary = $('#audio-calib-summary');
  if (summary) {
    summary.textContent = 'Offset calibré : 0 ms';
    summary.classList.remove('hidden');
  }
  toast('Décalage audio remis à 0 ms');
});
on('btn-audio-calib-close', 'click', () => {
  sfx.click();
  stopAudioCalib(true);
});
on('modal-audio-calib', 'click', (e) => {
  if (e.target && e.target.id === 'modal-audio-calib') stopAudioCalib(true);
});
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (e) => {
    const modal = $('#modal-audio-calib');
    if (!modal || modal.classList.contains('hidden')) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      stopAudioCalib(true);
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      tapAudioCalib();
    }
  });
}
on('s-opt-windowlevel', 'change', (e) => { // v1.3.82 #11
  store.setWindowLevel(e.target.value);
  applyUiPrefs();
  toast(e.target.value === 'standard' ? 'Fenêtres standard (éligible au classement)' : `Fenêtres ${e.target.value} — HORS classement en ligne`);
});
// v1.3.82 #5 : calibration de la latence tactile — 4 pulsations, le joueur tape au rythme, offset moyen stocké localement
on('btn-calibrate', 'click', () => {
  if (app.calibTimer) clearInterval(app.calibTimer); // v1.3.91 : une calibration en cours est remplacée
  app.calib = { beats: [], taps: [] };
  let n = 0;
  const z = $('#calib-zone');
  const hint = $('#calib-hint');
  if (hint) hint.textContent = 'Prépare-toi… 4 pulsations à 600 ms.';
  const iv = setInterval(() => {
    if (!app.calib) { clearInterval(iv); app.calibTimer = null; return; } // v1.3.91 : calibration déjà terminée (4 taps) -> stoppe le métronome (sinon TypeError calib.beats, calib=null)
    n++;
    app.calib.beats.push(performance.now());
    sfx.tap();
    if (z) { z.textContent = `● ${4 - n}`; z.classList.add('pulse'); setTimeout(() => z.classList.remove('pulse'), 120); }
    if (n >= 4) {
      clearInterval(iv);
      if (hint) hint.textContent = 'Tape 4 fois EN RYTHME sur la zone quand elle pulse.';
    }
  }, 600);
  app.calibTimer = iv; // v1.3.91
});
on('calib-zone', 'pointerdown', () => {
  if (!app.calib || !app.calib.beats.length || app.calib.taps.length >= 4) return;
  app.calib.taps.push(performance.now());
  if (app.calib.taps.length === 4) {
    const offs = app.calib.taps.map((t) => t - app.calib.beats.reduce((p, b) => (Math.abs(b - t) < Math.abs(p - t) ? b : p)));
    const off = Math.max(-100, Math.min(100, Math.round(offs.reduce((a, b) => a + b, 0) / offs.length)));
    store.setLatencyOffsetMs(off);
    toast(`🎚️ Latence mesurée : ${off >= 0 ? '+' : ''}${off} ms (hors classement si ≠ 0)`);
    if (app.calibTimer) { clearInterval(app.calibTimer); app.calibTimer = null; } // v1.3.91 : stoppe le métronome à la fin
    app.calib = null;
    const hint = $('#calib-hint');
    if (hint) hint.textContent = 'Calibration terminée.';
  }
});
// v1.3.82 #24 : duels asynchrones — liste des duels reçus dans l'écran Défis
export async function renderDuels() {
  const el = $('#duels-list');
  if (!el) return;
  el.innerHTML = '';
  try {
    const duels = await leaderboard.getDuels(app.save.pseudo);
    if (!duels.length) {
      el.innerHTML = '<div class="card-sub">Aucun duel en attente — défie un ami ⚔️ depuis l\'onglet « Amis » du classement.</div>';
      return;
    }
    for (const d of duels) {
      const row = document.createElement('div');
      row.className = 'card lb-row';
      row.innerHTML = `<span class="lb-rank">⚔️</span><div class="card-body"><div class="card-title">${escapeHtml(d.pseudo || '?')} te défie</div><div class="card-sub">${escapeHtml(levelLabel(d)) || 'niveau ?'} · à battre : ${d.score} pts</div></div>`;
      const b = document.createElement('button');
      b.className = 'btn small';
      b.textContent = 'Relever';
      b.addEventListener('click', () => {
        const lv = LEVELS.find((l) => l.id === Number(d.levelId)) || WEEKLY_LEVEL;
        if (lv) startLevel(lv);
      });
      row.appendChild(b);
      el.appendChild(row);
    }
  } catch {
    el.innerHTML = '<div class="card-sub">Duels indisponibles (hors ligne ?)</div>';
  }
}
// v1.3.80 : #29 — infobulle « 0 ms » (schéma)
export function openTimingHelp() { const m = $('#modal-timing'); if (m) m.classList.remove('hidden'); }
on('btn-help-timing', 'click', openTimingHelp);
on('btn-help-timing-levels', 'click', openTimingHelp);
on('btn-hud-help', 'click', openTimingHelp);
on('btn-timing-close', 'click', () => { const m = $('#modal-timing'); if (m) m.classList.add('hidden'); });
on('modal-timing', 'click', (e) => { if (e.target && e.target.id === 'modal-timing') e.target.classList.add('hidden'); });

// --- v1.3.47 : menu Paramètres (accessibilité + audio + touches + version + serveur) ---
export const ACTION_NAMES = { front: 'Roues AV', rear: 'Roues AR', swipe: 'Dépasser (swipe)', retry: 'Recommencer le niveau' }; // v1.3.49 : retry

export function renderSettings() {
  syncAccessCheckboxes('s-');
  const lb = $('#s-opt-linebeat');
  if (lb) lb.checked = app.save.lineBeat !== false;
  applyUiPrefs();
  updateSoundBtn();
  updateMusicBtn();
  const kf = $('#btn-key-front');
  const kr = $('#btn-key-rear');
  const ks = $('#btn-key-swipe');
  const kt = $('#btn-key-retry');
  if (kf) kf.textContent = keyLabel(app.save.keys.front);
  if (kr) kr.textContent = keyLabel(app.save.keys.rear);
  if (ks) ks.textContent = keyLabel(app.save.keys.swipe);
  if (kt) kt.textContent = keyLabel(app.save.keys.retry); // v1.3.49
  const hint = $('#key-capture-hint');
  if (hint) {
    hint.textContent = app.keyCapture
      ? `⌨️ Appuie sur une touche pour « ${ACTION_NAMES[app.keyCapture]} »… (Échap = annuler)`
      : 'Touche ou clique une action, puis appuie sur la touche ou le bouton voulu. Échap = annuler.';
  }
  const v = $('#set-version');
  if (v) v.textContent = `Version v${VERSION}`;
  const acc = $('#set-account');
  if (acc) {
    acc.textContent = app.save.uid
      ? `Compte lié${app.save.pseudo ? ` · ${app.save.pseudo}` : ''} — sauvegarde cloud active.`
      : 'Progression locale — connecte Google pour synchroniser.';
  }
  updateServerStatus();
  const blocked = $('#set-blocked');
  if (blocked) {
    const n = blockedIds().length;
    blocked.textContent = n ? `${n} joueur${n > 1 ? 's' : ''} masqué${n > 1 ? 's' : ''} sur cet appareil.` : 'Aucun joueur masqué.';
  }
}

// v1.3.58 : texte explicite de la CAUSE quand le serveur semble « injoignable »
export function serverStatusText(ok, p, ac) {
  if (ok && p) {
    const acTxt = ac && ac.configured ? ` · App Check ${ac.tokenOk === true ? '🟢 token OK' : ac.tokenOk === false ? '🔴 token INDISPONIBLE' : '🟡 non testé'}` : '';
    return `🟢 Firebase en ligne — ping ${p.ms} ms${acTxt}`;
  }
  // v1.3.59 : un 401 a DEUX causes possibles — la sonde auth (ping avec jeton) les départage :
  // sonde OK = règles exigent auth en lecture ; sonde KO = App Check Enforce sans token valide.
  // v1.3.62 : on ajoute l'état du token App Check (obtenu ou pas + erreur) pour cibler la cause.
  const acTxt = ac && ac.configured
    ? ` · App Check ${ac.appIdMissing ? '🔴 FIREBASE_APP_ID manquant — copier l\'ID d\'application de l\'app web (Firebase → ⚙️ Paramètres du projet → Vos applications) dans js/config.js' : ac.tokenOk === true ? '🟢 token OK' : ac.tokenOk === false ? `🔴 token KO (${ac.lastError || 'erreur inconnue'})` : '🟡 non testé'}`
    : '';
  if (p && p.reason === 'http-401') {
    if (p.authProbe && p.authProbe.ok) return '🟠 HTTP 401 anonyme mais OK connecté — les RÈGLES exigent auth en lecture : republier database.rules.json (scores/speedrun/challenges en ".read": true) — mode local' + acTxt;
    return '🟠 HTTP 401 même connecté — App Check Enforce actif sans token valide : la clé 6Lf7vCwu… doit être enregistrée dans Firebase → App Check → Apps (app web) + reCAPTCHA Enterprise API activée + roadtap.uk autorisé — mode local' + acTxt;
  }
  if (p && p.reason === 'http-403') {
    if (p.authProbe && p.authProbe.ok) return '🟠 HTTP 403 anonyme mais OK connecté — les RÈGLES refusent la lecture publique : republier database.rules.json — mode local' + acTxt;
    return '🟠 Firebase refuse (HTTP 403) — règles RTDB : scores/speedrun/challenges doivent garder ".read": true (voir database.rules.json) — mode local' + acTxt;
  }
  if (p && p.reason && p.reason.startsWith('http-')) return `🟠 Firebase répond HTTP ${p.status} — mode local (voir docs/FIREBASE.md §9)` + acTxt;
  if (p && p.reason === 'network') return `🔴 Firebase injoignable (réseau/DNS/CORS — ${p.error || 'essaie sans bloqueur d\'extensions'}) — mode local` + acTxt;
  return '🔴 Serveur injoignable (mode local)' + acTxt;
}

export async function updateServerStatus() {
  const el = $('#set-server');
  const hostEl = $('#set-host');
  if (!el) return;
  // v1.3.58 : on teste AUSSI notre propre hébergement (version.json same-origin, jamais caché
  // par le SW) pour distinguer « notre site ne répond pas » de « Firebase refuse ».
  if (hostEl) hostEl.textContent = '🏠 Hébergement : vérification…';
  try {
    const r = await fetch(`version.json?ts=${Date.now()}`, { cache: 'no-store' });
    if (r.ok) {
      const d = await r.json();
      if (hostEl) hostEl.textContent = `🏠 Hébergement : 🟢 OK${d && d.version ? ` (v${d.version} déployée)` : ''}`;
    } else if (hostEl) hostEl.textContent = `🏠 Hébergement : 🟠 HTTP ${r.status}`;
  } catch {
    if (hostEl) hostEl.textContent = '🏠 Hébergement : 🔴 injoignable (hors ligne ?)';
  }
  if (!navigator.onLine) {
    el.textContent = '🔴 Hors ligne (navigateur) — progression locale uniquement';
    return;
  }
  if (!leaderboard.isOnline()) {
    el.textContent = '🟡 Mode local (serveur non configuré) — voir docs/FIREBASE.md';
    return;
  }
  el.textContent = '🟡 Firebase : connexion au serveur…';
  const { ok, p } = await pingServer(); // v1.3.69 : sonde auth + retry 401 si jeton pas prêt
  const st = leaderboard.getLbStatus();
  let ac = null;
  try { ac = appCheckDebug(); } catch { ac = null; }
  el.textContent = serverStatusText(ok, p, ac) + (ok && st && st.writeError ? ` (⚠ ${st.writeError})` : '');
}

on('btn-settings-account', 'click', () => {
  sfx.click();
  const btn = $('#btn-pseudo');
  if (btn) btn.click();
});
on('btn-settings', 'click', () => {
  sfx.click();
  app.settingsFrom = 'more';
  renderSettings();
  show('screen-settings');
});
on('btn-menu-settings', 'click', () => {
  sfx.click();
  app.settingsFrom = 'menu';
  renderSettings();
  show('screen-settings');
});
on('btn-settings-back', 'click', () => {
  sfx.click();
  app.keyCapture = null;
  stopAudioCalib(true);
  if (app.settingsFrom === 'pause' && app.game && app.game.running) {
    // v1.3.52 : on revient à la pause (la partie reste en pause derrière)
    show('screen-game');
    $('#pause-overlay').classList.add('active');
  } else if (app.settingsFrom === 'menu') {
    show('screen-menu');
  } else {
    show('screen-more');
  }
});
// v1.3.52 : la pause embarque le menu Paramètres en entier
on('btn-pause-settings', 'click', () => {
  sfx.click();
  app.settingsFrom = 'pause';
  renderSettings();
  show('screen-settings');
});
on('btn-set-sound', 'click', () => {
  store.setSound(!app.save.sound);
  setEnabled(app.save.sound);
  setMusicEnabled(app.save.music && app.save.sound);
  updateSoundBtn();
  sfx.click();
  if (app.game && app.game.running && app.save.music && app.save.sound) startRhythmGroove(app.game.rhythm && app.game.rhythm.bpm);
  else if (!app.save.sound) stopRhythmGroove();
});
on('btn-set-music', 'click', () => {
  store.setMusic(!app.save.music);
  setMusicEnabled(app.save.music && app.save.sound);
  updateMusicBtn();
  sfx.click();
  if (app.game && app.game.running && app.save.music && app.save.sound) startRhythmGroove(app.game.rhythm && app.game.rhythm.bpm);
  else if (!app.save.music || !app.save.sound) stopRhythmGroove();
});
on('btn-set-refresh', 'click', () => {
  sfx.click();
  updateServerStatus();
});
on('btn-delete-account', 'click', () => {
  sfx.click();
  const modal = $('#delete-account-modal');
  const inp = $('#delete-account-input');
  if (inp) inp.value = '';
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('active');
  }
});
on('btn-delete-account-cancel', 'click', () => {
  sfx.click();
  const modal = $('#delete-account-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('active');
  }
});
on('btn-delete-account-confirm', 'click', async () => {
  sfx.click();
  const inp = $('#delete-account-input');
  const res = await deleteAccount({ confirmText: inp && inp.value });
  if (!res.ok && res.reason === 'confirm') {
    toast('Tape SUPPRIMER pour confirmer');
    return;
  }
  if (!res.ok && res.reason === 'reauth') {
    toast('Reconnecte-toi puis réessaie la suppression (sécurité Firebase)');
    return;
  }
  if (!res.ok) {
    toast('Suppression impossible pour le moment');
    return;
  }
  const modal = $('#delete-account-modal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('active');
  }
  toast('Compte et données locales supprimés');
  location.reload();
});
for (const [btnId, action] of [['btn-key-front', 'front'], ['btn-key-rear', 'rear'], ['btn-key-swipe', 'swipe'], ['btn-key-retry', 'retry']]) { // v1.3.49 : retry
  on(btnId, 'click', () => {
    sfx.click();
    app.keyCapture = action;
    renderSettings();
  });
}
