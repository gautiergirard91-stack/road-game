import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, SPECIAL_LEVELS, findLevelById, PACKS, SOUND_PACKS, DAILY_LEVEL_ID } from './data.js';
import { dailyLevelMatchingSeed } from './daily.js';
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
import { startLevel } from './session.js';
import { show } from './ui-progress.js';
import { shareReplayRun, shareableRunFrom } from './replay-share.js';

on('btn-replay', 'click', () => { // v1.3.79 : rejoue le meilleur run enregistré (mode lecture, hors classement)
  if (!app.lastRun) return;
  const rep = store.getReplay(app.lastRun.mode, app.lastRun.levelId);
  if (!rep || !rep.taps || !rep.taps.length) return;
  const level = app.lastRun.levelId === DAILY_LEVEL_ID
    ? dailyLevelMatchingSeed(rep.seed, rep.dailyDate)
    : findLevelById(app.lastRun.levelId);
  if (level) startLevel(level, rep);
});

// v1.3.90 : menu 🎞 Replays — 10 dernières parties : ▶ voir, 💾 télécharger (.json), ✕ supprimer
on('btn-replays', 'click', () => { sfx.click(); renderReplays(); show('screen-replays'); });
on('btn-replays-back', 'click', () => { sfx.click(); show('screen-more'); });

export function levelById(id, seed) {
  if (Number(id) === DAILY_LEVEL_ID) return dailyLevelMatchingSeed(seed);
  return findLevelById(id);
}

export function renderReplays() {
  const el = $('#replays-list');
  if (!el) return;
  const list = store.listReplays();
  el.innerHTML = '';
  if (!list.length) {
    el.innerHTML = '<div class="card-sub">Aucune partie enregistrée pour l’instant — joue une partie ! ▶</div>';
    return;
  }
  const pad = (n) => String(n).padStart(2, '0');
  for (const r of list) {
    const d = new Date(r.date || Date.now());
    const when = `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    const row = document.createElement('div');
    row.className = 'card lb-row';
    row.innerHTML = `<span class="lb-rank">${r.completed ? '🏁' : '💥'}</span><div class="card-body"><div class="card-title">${escapeHtml(r.levelName || ('Niv. ' + r.levelId))} — ${escapeHtml(String(r.mode || ''))}</div><div class="card-sub">${when} · ${r.score} pts · ⏱ ${fmtTime((r.timeMs || 0) / 1000)}</div></div>`;
    const watch = document.createElement('button');
    watch.className = 'btn small';
    watch.textContent = '▶';
    watch.title = 'Voir ce replay (mode lecture, hors classement)';
    watch.addEventListener('click', () => {
      const lvl = levelById(r.levelId, r.seed);
      if (!lvl) { toast('⚠️ Niveau introuvable pour ce replay'); return; }
      if (!r.taps || !r.taps.length) { toast('⚠️ Ce replay n’a pas de taps enregistrés'); return; }
      sfx.click();
      startLevel(lvl, r); // v1.3.90 : r sert de replayPlay (taps rejoués à leur instant)
    });
    const share = document.createElement('button');
    share.className = 'btn small';
    share.textContent = '🔗';
    share.title = 'Partager le lien du replay';
    share.addEventListener('click', () => {
      const packed = shareableRunFrom(r);
      if (!packed) { toast('⚠️ Ce replay n’a pas de taps enregistrés'); return; }
      shareReplayRun(packed);
    });
    const dl = document.createElement('button');
    dl.className = 'btn small';
    dl.textContent = '💾';
    dl.title = 'Télécharger ce replay (.json)';
    dl.addEventListener('click', () => downloadReplay(r));
    const del = document.createElement('button');
    del.className = 'btn small';
    del.textContent = '✕';
    del.title = 'Supprimer ce replay';
    del.addEventListener('click', () => { store.deleteReplay(r.id); sfx.click(); renderReplays(); });
    row.appendChild(watch);
    row.appendChild(share);
    row.appendChild(dl);
    row.appendChild(del);
    el.appendChild(row);
  }
}

export function downloadReplay(r) { // v1.3.90 : export .json téléchargeable sur le PC/ téléphone
  const payload = { app: 'roadtap-racer', version: VERSION, exportedAt: new Date().toISOString(), ...r };
  const blob = new Blob([JSON.stringify(payload, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  const d = new Date(r.date || Date.now());
  const pad = (n) => String(n).padStart(2, '0');
  a.download = `roadtap-replay-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}-niv${r.levelId}-${r.score | 0}pts.json`;
  a.href = URL.createObjectURL(blob);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('💾 Replay téléchargé (.json)');
}

// v1.3.94 : latence pipeline d'entrée (tactile ~30-100 ms sur téléphone) mesurée via event.timeStamp :
// performance.now() - e.timeStamp = délai entre la création de l'event et l'arrivée dans le handler.
