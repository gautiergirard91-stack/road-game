import { app } from './state.js';
import { $, on, toast } from './dom.js';
import { findLevelById, findSkin, DAILY_LEVEL_ID } from './data.js';
import { dailyLevelMatchingSeed } from './daily.js';
import { sfx } from './audio.js';
import { show } from './ui-progress.js';
import { startLevel, startGhostChallenge } from './session.js';
import { decodeReplay, readReplayFromLocation, runToSharePayload, buildReplayUrl, buildChallengeUrl } from './replay-codec.js';
import { challengeShareMessage } from './ghost.js';

export function shareableRunFrom(rep, extras = {}) {
  if (!rep || !Array.isArray(rep.taps) || !rep.taps.length) return null;
  return {
    levelId: extras.levelId ?? rep.levelId,
    mode: extras.mode || rep.mode || 'auto',
    score: extras.score ?? rep.score ?? 0,
    perfectCount: extras.perfectCount ?? rep.perfectCount ?? rep.perfects ?? 0,
    comboMax: extras.comboMax ?? rep.comboMax ?? rep.bestCombo ?? 0,
    seed: extras.seed ?? rep.seed,
    timeMs: extras.timeMs ?? rep.timeMs ?? 0,
    carId: extras.carId || rep.carId || app.save.skin || 'default',
    playerName: extras.playerName || rep.playerName || app.save.pseudo || 'Pilote',
    completed: extras.completed ?? rep.completed ?? true,
    rhythm: extras.rhythm ?? rep.rhythm ?? 0,
    taps: rep.taps,
  };
}

function shareOrigin() {
  return (typeof location !== 'undefined' && location.origin && location.origin !== 'null')
    ? location.origin
    : 'https://roadtap.uk';
}

export function replayUrlFor(run) {
  const payload = runToSharePayload(run);
  return buildReplayUrl(payload, shareOrigin());
}

export function challengeUrlFor(run) {
  const payload = runToSharePayload(run);
  return buildChallengeUrl(payload, shareOrigin());
}

async function shareTextUrl(title, text, url, copiedToast) {
  try {
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast(copiedToast);
  } catch {
    toast(url);
  }
}

export async function shareReplayRun(run) {
  const packed = shareableRunFrom(run, run);
  if (!packed) {
    toast('⚠️ Pas de replay à partager');
    return;
  }
  const url = replayUrlFor(packed);
  const title = 'Road Tap Racer — replay';
  const text = `▶ ${packed.playerName} · ${packed.score} pts — regarde ce replay`;
  await shareTextUrl(title, text, url, 'Lien du replay copié !');
}

export async function shareChallengeRun(run) {
  const packed = shareableRunFrom(run, run);
  if (!packed) {
    toast('⚠️ Pas de fantôme à envoyer');
    return;
  }
  const url = challengeUrlFor(packed);
  const title = 'Road Tap Racer — défi fantôme';
  const text = challengeShareMessage(packed.score);
  await shareTextUrl(title, text, url, 'Lien du défi copié !');
}

function setChromeVisible(on) {
  const el = $('#replay-chrome');
  if (el) el.classList.toggle('hidden', !on);
}

function updateBanner(rep, level) {
  const skin = findSkin(rep.carId);
  const banner = $('#replay-banner');
  if (banner) {
    banner.textContent = `${rep.playerName || 'Pilote'} · ${level ? level.name : 'Niveau'} · ${skin ? skin.name : 'Voiture'} · ${rep.score || 0} pts`;
  }
}

export function hideGhostChooser() {
  const el = $('#ghost-chooser');
  if (el) el.classList.add('hidden');
}

export function showGhostChooser(decoded) {
  const el = $('#ghost-chooser');
  if (!el || !decoded) return false;
  const level = decoded.levelId === DAILY_LEVEL_ID
    ? dailyLevelMatchingSeed(decoded.seed)
    : findLevelById(decoded.levelId);
  app.pendingShare = decoded;
  const title = $('#ghost-chooser-title');
  const sub = $('#ghost-chooser-sub');
  if (title) title.textContent = `👻 ${decoded.playerName || 'Pilote'} te défie`;
  if (sub) {
    sub.textContent = `${level ? level.name : 'Niveau'} · ${decoded.score || 0} pts · ${decoded.mode || 'auto'}`;
  }
  el.classList.remove('hidden');
  return true;
}

export function syncReplayChrome() {
  if (!app.sharedReplay || !app.game) return;
  const playBtn = $('#btn-rp-play');
  if (playBtn) playBtn.textContent = app.game.paused ? 'Lecture' : 'Pause';
  const speedBtn = $('#btn-rp-speed');
  if (speedBtn) speedBtn.textContent = (app.replayRate || 1) === 2 ? '2×' : '1×';
  const bar = $('#rp-progress');
  const dur = Math.max(1, app.sharedReplay.timeMs || ((app.sharedReplay.taps.at(-1) || {}).t || 1));
  const now = Math.min(dur, (app.game.time || 0) * 1000);
  if (bar) bar.value = String(Math.round((now / dur) * 1000));
}

export function startSharedReplay(decoded) {
  const level = decoded.levelId === DAILY_LEVEL_ID
    ? dailyLevelMatchingSeed(decoded.seed)
    : findLevelById(decoded.levelId);
  if (!level) {
    toast('Replay illisible — retour au menu');
    clearReplayQuery();
    show('screen-menu');
    return false;
  }
  hideGhostChooser();
  app.sharedReplay = decoded;
  app.replayRate = 1;
  app.lastSharedLevel = level;
  app.ghostChallenge = null;
  const skinOk = Boolean(findSkin(decoded.carId));
  startLevel(level, {
    ...decoded,
    skinId: skinOk ? decoded.carId : 'default',
    shared: true,
  });
  const hud = $('#hud');
  if (hud) hud.classList.add('hidden');
  setChromeVisible(true);
  updateBanner(decoded, level);
  const hudPause = $('#btn-pause');
  if (hudPause) hudPause.classList.add('hidden');
  syncReplayChrome();
  return true;
}

export function clearReplayQuery() {
  if (typeof history === 'undefined' || typeof location === 'undefined') return;
  const url = new URL(location.href);
  url.searchParams.delete('replay');
  url.searchParams.delete('challenge');
  const hash = url.hash || '';
  if (hash.startsWith('#replay=') || hash.startsWith('#challenge=')) url.hash = '';
  history.replaceState({}, '', url.pathname + url.search + url.hash);
}

export function bootSharedReplay() {
  const found = readReplayFromLocation();
  if (!found.present) return false;
  const decoded = decodeReplay(found.payload);
  if (!decoded.ok) {
    toast('Replay illisible — retour au menu');
    clearReplayQuery();
    show('screen-menu');
    return false;
  }
  return showGhostChooser(decoded.replay);
}

export function hideSharedReplayChrome() {
  setChromeVisible(false);
  const hudPause = $('#btn-pause');
  if (hudPause) hudPause.classList.remove('hidden');
  const hud = $('#hud');
  if (hud) hud.classList.remove('hidden');
}

on('btn-share-replay', 'click', () => {
  sfx.click();
  shareReplayRun(app.lastShareReplay);
});

on('btn-challenge-friend', 'click', () => {
  sfx.click();
  shareChallengeRun(app.lastShareReplay);
});

on('btn-ghost-send', 'click', () => {
  sfx.click();
  shareChallengeRun(app.lastShareReplay);
});

on('btn-ghost-retry', 'click', () => {
  sfx.click();
  if (app.ghostChallenge) startGhostChallenge(app.ghostChallenge);
});

on('btn-ghost-watch', 'click', () => {
  sfx.click();
  if (!app.pendingShare) return;
  startSharedReplay(app.pendingShare);
});

on('btn-ghost-fight', 'click', () => {
  sfx.click();
  const replay = app.pendingShare;
  hideGhostChooser();
  clearReplayQuery();
  if (replay) startGhostChallenge(replay);
});

on('btn-ghost-close', 'click', () => {
  sfx.click();
  hideGhostChooser();
  app.pendingShare = null;
  clearReplayQuery();
  show('screen-menu');
});

on('btn-rp-play', 'click', () => {
  if (!app.game) return;
  app.game.paused = !app.game.paused;
  syncReplayChrome();
});

on('btn-rp-restart', 'click', () => {
  if (!app.sharedReplay || !app.lastSharedLevel) return;
  startSharedReplay(app.sharedReplay);
});

on('btn-rp-speed', 'click', () => {
  app.replayRate = (app.replayRate || 1) === 2 ? 1 : 2;
  syncReplayChrome();
});

on('btn-rp-playlevel', 'click', () => {
  const level = app.lastSharedLevel;
  hideSharedReplayChrome();
  app.sharedReplay = null;
  app.replayRate = 1;
  clearReplayQuery();
  if (app.game) app.game.running = false;
  if (level) startLevel(level);
  else show('screen-menu');
});

on('rp-progress', 'input', () => {
  // lecture seule : la barre suit le temps, on ne seek pas (déterminisme 60 fps)
  syncReplayChrome();
});
